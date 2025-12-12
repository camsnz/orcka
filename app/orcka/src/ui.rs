use crate::app::{App, InputMode};
use crate::model::FileSystemNode;
use crate::tree::TreeView;
use ratatui::layout::{Constraint, Direction, Layout};
use ratatui::style::{Color, Modifier, Style};
use ratatui::widgets::{Block, Borders, Paragraph, StatefulWidget};
use ratatui::Frame;

pub fn ui(f: &mut Frame, app: &mut App) {
    let chunks = Layout::default()
        .direction(Direction::Vertical)
        .constraints([Constraint::Min(0), Constraint::Length(3)].as_ref())
        .split(f.area());

    let list_block = Block::default()
        .borders(Borders::ALL)
        .title(format!(
            "Orcka - {} (h: Hidden, /: Search, q: Quit)",
            app.tree_state.root.name
        ));

    let tree_view: TreeView<FileSystemNode> = TreeView::new()
        .block(list_block)
        .highlight_style(
            Style::default()
                .add_modifier(Modifier::BOLD)
                .bg(Color::DarkGray),
        )
        .highlight_symbol("> ");

    StatefulWidget::render(tree_view, chunks[0], f.buffer_mut(), &mut app.tree_state);

    // Status Bar
    let path_str = app.current_path.to_string_lossy();

    match app.input_mode {
        InputMode::Search => {
            let search_block = Block::default().borders(Borders::ALL).title("Search");
            let p = Paragraph::new(app.search_query()).block(search_block);
            f.render_widget(p, chunks[1]);
        }
        InputMode::Normal => {
            let text = if !app.search_query().is_empty() {
                format!("PATH: {} | Filter: {}", path_str, app.search_query())
            } else {
                format!("PATH: {}", path_str)
            };

            let status_block = Block::default().borders(Borders::ALL).title("Status");
            let p = Paragraph::new(text).block(status_block);
            f.render_widget(p, chunks[1]);
        }
    }
}
