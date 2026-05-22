mod commands;
mod compare_session;
mod session;
mod settings_store;

use session::AppState;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .manage(AppState::default())
        .invoke_handler(tauri::generate_handler![
            commands::filter_drop_paths,
            commands::compute_diff,
            commands::get_diff_result,
            commands::preview_hunk_context,
            commands::analyze_hunk,
            commands::chat_hunk,
            commands::get_ai_settings,
            commands::save_ai_settings,
            commands::get_context_settings,
            commands::save_context_settings,
            commands::list_provider_presets_cmd,
            commands::list_folder_pairs,
            commands::compute_folder_diff,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
