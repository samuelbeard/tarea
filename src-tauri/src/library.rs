use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use tauri::Manager;

const LIBRARY_DIR: &str = "Tarea";
const SETTINGS_FILE: &str = "settings.json";

/// What happens to unfinished todos on past days when Tarea opens or a new day starts.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "snake_case")]
pub enum CarryForward {
    #[default]
    Automatic,
    Ask,
    Never,
}

#[derive(Debug, Serialize, Deserialize, Default)]
struct Settings {
    library: Option<String>,
    #[serde(default, deserialize_with = "lenient_carry_forward")]
    carry_forward: CarryForward,
}

/// A value Tarea doesn't know asks first, so a typo never moves files or hides the folder.
fn lenient_carry_forward<'de, D: serde::Deserializer<'de>>(
    de: D,
) -> Result<CarryForward, D::Error> {
    let value = serde_json::Value::deserialize(de)?;
    Ok(serde_json::from_value(value).unwrap_or(CarryForward::Ask))
}

fn settings_file(config_dir: &Path) -> PathBuf {
    config_dir.join(SETTINGS_FILE)
}

fn config_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_config_dir()
        .map_err(|err| format!("Could not find app settings: {err}"))
}

fn read_settings(config_dir: &Path) -> Result<Settings, String> {
    let path = settings_file(config_dir);
    if !path.exists() {
        return Ok(Settings::default());
    }
    let raw = fs::read_to_string(&path).map_err(|err| format!("Could not read settings: {err}"))?;
    serde_json::from_str(&raw).map_err(|err| format!("Could not read settings: {err}"))
}

fn write_settings(config_dir: &Path, settings: &Settings) -> Result<(), String> {
    fs::create_dir_all(config_dir).map_err(|err| format!("Could not save settings: {err}"))?;
    let raw = serde_json::to_string_pretty(settings)
        .map_err(|err| format!("Could not save settings: {err}"))?;
    fs::write(settings_file(config_dir), raw)
        .map_err(|err| format!("Could not save settings: {err}"))
}

pub fn read_library(config_dir: &Path) -> Result<Option<PathBuf>, String> {
    let Some(library) = read_settings(config_dir)?.library else {
        return Ok(None);
    };
    let library = PathBuf::from(library);
    if library.is_dir() {
        Ok(Some(library))
    } else {
        Ok(None)
    }
}

/// Uses the `Tarea` folder inside `parent`, creating it if needed. Picking a `Tarea` folder
/// itself uses it as-is, so choosing an existing library never nests a second one inside it.
pub fn create_library(parent: &Path) -> Result<PathBuf, String> {
    if !parent.is_dir() {
        return Err("Choose a folder that exists.".into());
    }
    let library = if parent.file_name().is_some_and(|name| name == LIBRARY_DIR) {
        parent.to_path_buf()
    } else {
        parent.join(LIBRARY_DIR)
    };
    fs::create_dir_all(&library)
        .map_err(|err| format!("Could not create the Tarea folder: {err}"))?;
    library
        .canonicalize()
        .map_err(|err| format!("Could not open the Tarea folder: {err}"))
}

pub fn save_library(config_dir: &Path, library: &Path) -> Result<(), String> {
    // Choosing a folder again is the way out of an unreadable settings file, so it starts afresh.
    let settings = Settings {
        library: Some(library.to_string_lossy().into_owned()),
        ..read_settings(config_dir).unwrap_or_default()
    };
    write_settings(config_dir, &settings)
}

fn save_carry_forward(config_dir: &Path, carry_forward: CarryForward) -> Result<(), String> {
    let settings = Settings {
        carry_forward,
        ..read_settings(config_dir)?
    };
    write_settings(config_dir, &settings)
}

pub fn carry_forward(app: &tauri::AppHandle) -> Result<CarryForward, String> {
    Ok(read_settings(&config_dir(app)?)?.carry_forward)
}

/// Held while a command touches the library. Commands run off the main thread, so this keeps
/// their file changes from interleaving.
#[derive(Default)]
pub struct LibraryLock(Mutex<()>);

/// Runs `f` on the chosen library while holding the library lock.
pub fn with_library<T>(
    app: &tauri::AppHandle,
    f: impl FnOnce(&Path) -> Result<T, String>,
) -> Result<T, String> {
    let lock = app.state::<LibraryLock>();
    let _guard = lock
        .0
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner());
    f(&require_library(app)?)
}

fn require_library(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let config_dir = config_dir(app)?;
    read_library(&config_dir)?.ok_or_else(|| "Choose a folder for your todos first.".into())
}

#[tauri::command(async)]
pub fn get_library(app: tauri::AppHandle) -> Result<Option<String>, String> {
    let config_dir = config_dir(&app)?;
    Ok(read_library(&config_dir)?.map(|path| path.to_string_lossy().into_owned()))
}

#[tauri::command(async)]
pub fn set_library(app: tauri::AppHandle, parent_path: String) -> Result<String, String> {
    let lock = app.state::<LibraryLock>();
    let _guard = lock
        .0
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner());
    let library = create_library(Path::new(&parent_path))?;
    let config_dir = config_dir(&app)?;
    save_library(&config_dir, &library)?;
    Ok(library.to_string_lossy().into_owned())
}

#[tauri::command(async)]
pub fn get_carry_forward(app: tauri::AppHandle) -> Result<CarryForward, String> {
    carry_forward(&app)
}

#[tauri::command(async)]
pub fn set_carry_forward(app: tauri::AppHandle, mode: CarryForward) -> Result<(), String> {
    let lock = app.state::<LibraryLock>();
    let _guard = lock
        .0
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner());
    save_carry_forward(&config_dir(&app)?, mode)
}

#[cfg(test)]
mod tests {
    use super::*;

    struct TempDir(PathBuf);

    impl TempDir {
        fn new(label: &str) -> Self {
            let nanos = std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos();
            let path = std::env::temp_dir().join(format!("tarea-{label}-{nanos}"));
            fs::create_dir_all(&path).unwrap();
            Self(path)
        }

        fn path(&self) -> &Path {
            &self.0
        }
    }

    impl Drop for TempDir {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    #[test]
    fn creates_tarea_folder_and_remembers_it_until_it_disappears() {
        let parent = TempDir::new("parent");
        let config = TempDir::new("config");
        let library = create_library(parent.path()).unwrap();
        assert_eq!(library.file_name().unwrap(), "Tarea");
        assert!(library.is_dir());

        save_library(config.path(), &library).unwrap();
        let stored = read_library(config.path()).unwrap().unwrap();
        assert_eq!(stored, library);

        fs::remove_dir_all(&library).unwrap();
        assert!(read_library(config.path()).unwrap().is_none());
    }

    #[test]
    fn picking_an_existing_tarea_folder_uses_it_directly() {
        let parent = TempDir::new("reuse");
        let first = create_library(parent.path()).unwrap();
        let again = create_library(&first).unwrap();
        assert_eq!(again, first);
        assert!(!first.join("Tarea").exists());
    }

    #[test]
    fn carry_forward_and_library_are_saved_without_losing_each_other() {
        let parent = TempDir::new("carry-parent");
        let config = TempDir::new("carry-config");
        let library = create_library(parent.path()).unwrap();
        let mode = || read_settings(config.path()).unwrap().carry_forward;
        assert_eq!(mode(), CarryForward::Automatic);

        save_carry_forward(config.path(), CarryForward::Never).unwrap();
        save_library(config.path(), &library).unwrap();
        assert_eq!(mode(), CarryForward::Never);
        save_carry_forward(config.path(), CarryForward::Ask).unwrap();
        assert_eq!(mode(), CarryForward::Ask);
        assert_eq!(read_library(config.path()).unwrap().unwrap(), library);
    }

    #[test]
    fn settings_from_before_carry_forward_stay_automatic_and_unknown_values_ask() {
        let config = TempDir::new("carry-legacy");
        let mode = |raw: &str| {
            fs::write(settings_file(config.path()), raw).unwrap();
            read_settings(config.path()).unwrap().carry_forward
        };
        assert_eq!(mode(r#"{"library": null}"#), CarryForward::Automatic);
        assert_eq!(mode(r#"{"carry_forward": "nevr"}"#), CarryForward::Ask);
    }

    #[test]
    fn missing_settings_mean_no_library() {
        let config = TempDir::new("empty-config");
        assert!(read_library(config.path()).unwrap().is_none());
    }
}
