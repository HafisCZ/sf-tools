use std::collections::{HashMap, HashSet};
use std::sync::Arc;

use crate::game::{get_key, quote, Game};

struct Update {
    time: u64,
    character: String,
    url: String,
    text: String,
}

#[derive(Clone)]
pub struct Tally {
    started_at: u64,
    updates: Vec<Arc<Update>>,
}

const MAX_LENGTH: usize = 2_500_000;

impl Tally {
    pub fn start(game: Option<&Game>, time: u64) -> Tally {
        let mut tally = Tally {
            started_at: time,
            updates: Vec::new(),
        };

        if let Some(game) = game {
            tally.add(game, &[], time);
        }

        tally
    }

    pub fn add(&mut self, game: &Game, changed_items: &[String], time: u64) -> bool {
        let Some(character) = game.character() else {
            return false;
        };

        let is_known = self
            .updates
            .iter()
            .any(|update| update.character == character);

        let text = if is_known {
            changed_items.join("&")
        } else {
            game.text()
        };

        if text.is_empty() {
            return false;
        }

        self.updates.push(Arc::new(Update {
            time,
            character,
            url: game.url().to_string(),
            text,
        }));

        let length: usize = self.updates.iter().map(|update| update.text.len()).sum();

        if length > MAX_LENGTH {
            self.merge_oldest_updates();
        }

        true
    }

    fn merge_oldest_updates(&mut self) {
        let newer = self.updates.split_off(self.updates.len().div_ceil(2));

        let mut known = HashSet::new();
        let mut starts = Vec::new();
        let mut merged: Vec<Arc<Update>> = Vec::new();

        for update in self.updates.drain(..) {
            if known.insert(update.character.clone()) {
                starts.push(update);
                continue;
            }

            match merged
                .iter_mut()
                .find(|older| older.character == update.character)
            {
                Some(older) => *older = Arc::new(merge_updates(older, &update)),
                None => merged.push(update),
            }
        }

        self.updates.extend(starts);
        self.updates.extend(merged);
        self.updates.extend(newer);
    }

    pub fn to_json(&self) -> String {
        let updates: Vec<String> = self
            .updates
            .iter()
            .map(|update| {
                format!(
                    "{{\"time\":{},\"character\":{},\"url\":{},\"text\":{}}}",
                    update.time,
                    quote(&update.character),
                    quote(&update.url),
                    quote(&update.text)
                )
            })
            .collect();

        format!(
            "{{\"startedAt\":{},\"updates\":[{}]}}",
            self.started_at,
            updates.join(",")
        )
    }
}

fn merge_updates(older: &Update, newer: &Update) -> Update {
    let mut items: Vec<&str> = Vec::new();
    let mut positions = HashMap::new();

    for item in older.text.split('&').chain(newer.text.split('&')) {
        match positions.get(&get_key(item)) {
            Some(position) => items[*position] = item,
            None => {
                positions.insert(get_key(item), items.len());
                items.push(item);
            }
        }
    }

    Update {
        time: newer.time,
        character: newer.character.clone(),
        url: newer.url.clone(),
        text: items.join("&"),
    }
}
