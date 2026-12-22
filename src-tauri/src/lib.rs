mod library;
mod todo;

/// Replaces the default macOS menu so the app menu can hold Settings… and Help can list shortcuts.
/// Setting a menu drops the defaults, so the standard Edit and Window menus are rebuilt too;
/// without Edit, copy and paste stop working in text fields.
#[cfg(target_os = "macos")]
fn install_menu(app: &tauri::App) -> tauri::Result<()> {
    use tauri::menu::{MenuBuilder, MenuItemBuilder, SubmenuBuilder};
    use tauri::Emitter;

    // A plain Quit exits at once; closing the window instead lets the page save open edits first.
    let quit = MenuItemBuilder::with_id("quit", "Quit Tarea")
        .accelerator("CmdOrCtrl+Q")
        .build(app)?;
    let settings = MenuItemBuilder::with_id("settings", "Settings…")
        .accelerator("CmdOrCtrl+,")
        .build(app)?;
    let updates = MenuItemBuilder::with_id("check-updates", "Check for Updates…").build(app)?;
    let app_menu = SubmenuBuilder::new(app, "Tarea")
        .about(None)
        .item(&updates)
        .separator()
        .item(&settings)
        .separator()
        .services()
        .separator()
        .hide()
        .hide_others()
        .show_all()
        .separator()
        .item(&quit)
        .build()?;
    let edit_menu = SubmenuBuilder::new(app, "Edit")
        .undo()
        .redo()
        .separator()
        .cut()
        .copy()
        .paste()
        .select_all()
        .build()?;
    let shortcuts = MenuItemBuilder::with_id("shortcuts", "Keyboard Shortcuts")
        .accelerator("CmdOrCtrl+/")
        .build(app)?;
    let window_menu = SubmenuBuilder::new(app, "Window")
        .minimize()
        .maximize()
        .fullscreen()
        .separator()
        .close_window()
        .build()?;
    let help_menu = SubmenuBuilder::new(app, "Help").item(&shortcuts).build()?;
    let menu = MenuBuilder::new(app)
        .items(&[&app_menu, &edit_menu, &window_menu, &help_menu])
        .build()?;
    app.set_menu(menu)?;
    app.on_menu_event(|app, event| {
        if event.id().as_ref() == "quit" {
            use tauri::Manager;
            match app.get_webview_window("main") {
                Some(window) => {
                    let _ = window.close();
                }
                None => app.exit(0),
            }
            return;
        }
        let name = match event.id().as_ref() {
            "settings" => "open-settings",
            "shortcuts" => "open-shortcuts",
            "check-updates" => "check-updates",
            _ => return,
        };
        let _ = app.emit(name, ());
    });
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();

    // Must be registered first. A second launch would otherwise write to the same library
    // files as the running instance, so it exits and the existing window is brought forward.
    #[cfg(desktop)]
    let builder = builder.plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
        use tauri::Manager;
        if let Some(window) = app.get_webview_window("main") {
            let _ = window.unminimize();
            let _ = window.show();
            let _ = window.set_focus();
        }
    }));

    #[cfg(desktop)]
    let builder = builder.plugin(tauri_plugin_updater::Builder::new().build());

    builder
        .manage(library::LibraryLock::default())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_process::init())
        .setup(|_app| {
            #[cfg(target_os = "macos")]
            install_menu(_app)?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            library::get_library,
            library::set_library,
            library::get_carry_forward,
            library::set_carry_forward,
            todo::prepare_today,
            todo::carry_forward_now,
            todo::list_days,
            todo::load_day,
            todo::create_todo,
            todo::update_todo,
            todo::add_todo_update,
            todo::edit_todo_update,
            todo::delete_todo_update,
            todo::move_todo,
            todo::reorder_todos,
            todo::delete_todo,
            todo::save_note,
            todo::recent_projects,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
