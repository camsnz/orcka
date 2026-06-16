//! Abstract tree node trait definition.
//!
//! This module provides the core `TreeNode` trait that data structures must implement
//! to be used with the tree UI component in `crate::tui::tree`.

/// Trait that any tree data source must implement.
pub trait TreeNode: Clone {
    /// Display name for the node
    fn name(&self) -> &str;
    /// Whether this node can be expanded (has or can have children)
    fn is_expandable(&self) -> bool;
    /// Whether this node is currently expanded
    fn is_expanded(&self) -> bool;
    /// Set expanded state
    fn set_expanded(&mut self, expanded: bool);
    /// Get children of this node
    fn children(&self) -> &[Self];
    /// Get mutable children
    fn children_mut(&mut self) -> &mut Vec<Self>;
}
