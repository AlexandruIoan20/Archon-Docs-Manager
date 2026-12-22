import type { Migration } from './index'

/**
 * Node → file links (plan 25): which node of which diagram opens which file.
 * Rows go with their node, and so with their file (`diagram_nodes` cascades).
 * Files indexed before this version had no links, so nothing is filled in here.
 */
export const migration003NodeLinks: Migration = {
  version: 3,
  name: 'node-links',
  up: (db) => {
    db.exec(`
      CREATE TABLE node_links (
        file_id   TEXT NOT NULL,
        node_id   TEXT NOT NULL,
        target_id TEXT NOT NULL,
        PRIMARY KEY (file_id, node_id),
        FOREIGN KEY (file_id, node_id)
          REFERENCES diagram_nodes(file_id, node_id) ON DELETE CASCADE
      );
      CREATE INDEX node_links_target ON node_links(target_id);
    `)
  }
}
