// Stage 19 — accessible, bounded combat notifications and event feed.
export class CombatFeed {
  constructor({ feed, announcement, limit = 4 }) {
    this.feed = feed;
    this.announcement = announcement;
    this.limit = Math.max(1, Math.min(6, Number(limit) || 4));
    this.entries = [];
    this.announcementRemaining = 0;
  }

  push(title, detail = '', tone = 'neutral', duration = 4.2) {
    if (!this.feed || !title) return;
    const item = document.createElement('div');
    item.className = 'combat-feed-entry';
    item.dataset.tone = ['friendly', 'hostile', 'warning', 'success'].includes(tone) ? tone : 'neutral';
    const heading = document.createElement('strong');
    heading.textContent = String(title).slice(0, 72);
    item.append(heading);
    if (detail) {
      const copy = document.createElement('span');
      copy.textContent = String(detail).slice(0, 110);
      item.append(copy);
    }
    this.feed.prepend(item);
    this.entries.unshift({ element: item, remaining: Math.max(1, Math.min(12, Number(duration) || 4.2)) });
    while (this.entries.length > this.limit) this.entries.pop().element.remove();
  }

  announce(title, detail = '', tone = 'neutral', duration = 2.8) {
    if (!this.announcement || !title) return;
    this.announcement.replaceChildren();
    this.announcement.dataset.tone = ['friendly', 'hostile', 'warning', 'success'].includes(tone) ? tone : 'neutral';
    const heading = document.createElement('strong');
    heading.textContent = String(title).slice(0, 72);
    this.announcement.append(heading);
    if (detail) {
      const copy = document.createElement('span');
      copy.textContent = String(detail).slice(0, 110);
      this.announcement.append(copy);
    }
    this.announcement.classList.add('visible');
    this.announcementRemaining = Math.max(1, Math.min(8, Number(duration) || 2.8));
  }

  update(dt) {
    const delta = Math.max(0, Math.min(.25, Number(dt) || 0));
    for (let i = this.entries.length - 1; i >= 0; i--) {
      const entry = this.entries[i];
      entry.remaining -= delta;
      if (entry.remaining <= 0) {
        entry.element.remove();
        this.entries.splice(i, 1);
      }
    }
    if (this.announcementRemaining > 0) {
      this.announcementRemaining -= delta;
      if (this.announcementRemaining <= 0) {
        this.announcement?.classList.remove('visible');
        this.announcement?.replaceChildren();
      }
    }
  }

  clear() {
    for (const entry of this.entries) entry.element.remove();
    this.entries.length = 0;
    this.announcement?.classList.remove('visible');
    this.announcement?.replaceChildren();
    this.announcementRemaining = 0;
  }
}
