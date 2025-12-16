use crate::app::{App, InputMode};
use crate::model::FileSystemNode;
use crate::tree::TreeView;
use ratatui::Frame;
use ratatui::layout::{Constraint, Direction, Layout};
use ratatui::style::{Color, Modifier, Style};
use ratatui::widgets::{Block, Borders, Paragraph, StatefulWidget};

pub fn ui(f: &mut Frame, app: &mut App) {
    let chunks = Layout::default()
        .direction(Direction::Vertical)
        .constraints([Constraint::Min(0)].as_ref())
        .split(f.area());

    // Status Bar
    let path_str = app.current_path.to_string_lossy();

    let status_bar_text = if !app.search_query().is_empty() {
        format!("[ {} ] Filter: {}", path_str, app.search_query())
    } else {
        format!("[ {} ]", path_str)
    };

    let list_block = Block::default()
        .borders(Borders::ALL)
        .title(format!("[ {} (h)idden (q)uit) ]", app.tree_state.root.name))
        .title_bottom(status_bar_text);

    let tree_view: TreeView<FileSystemNode> = TreeView::new()
        .block(list_block)
        .highlight_style(
            Style::default()
                .add_modifier(Modifier::BOLD)
                .bg(Color::DarkGray),
        )
        .highlight_symbol("> ");

    StatefulWidget::render(tree_view, chunks[0], f.buffer_mut(), &mut app.tree_state);

    // match app.input_mode {
    //     InputMode::Search => {
    //         let search_block = Block::default().borders(Borders::ALL).title("Search");
    //         let p = Paragraph::new(app.search_query()).block(search_block);
    //         f.render_widget(p, chunks[1]);
    //     }
    //     InputMode::Normal => {}
    // }
}
