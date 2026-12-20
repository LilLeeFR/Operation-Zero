// Stage 19 — accessible, bounded combat notifications and event feed.
export class CombatFeed {
  constructor({ feed, announcement, limit = 4 }) {
    this.feed = feed;
    this.announcement = announcement;
    this.limit = Math.max(1, Math.min(6, Number(limit) || 4));
    this.entries = [];
    this.announcementRemaining = 0;
    this.announcementQueue = [];
    this.currentAnnouncement = null;
    this.maxAnnouncementQueue = 4;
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

  announcementPriority(tone) {
    return tone === 'success' ? 3 : tone === 'warning' || tone === 'hostile' ? 2 : tone === 'friendly' ? 1 : 0;
  }

  renderAnnouncement(item) {
    if (!this.announcement || !item) return;
    this.announcement.replaceChildren();
    this.announcement.dataset.tone = item.tone;
    const heading = document.createElement('strong');
    heading.textContent = item.title;
    this.announcement.append(heading);
    if (item.detail) {
      const copy = document.createElement('span');
      copy.textContent = item.detail;
      this.announcement.append(copy);
    }
    this.announcement.classList.add('visible');
    this.currentAnnouncement = item;
    this.announcementRemaining = item.duration;
  }

  showNextAnnouncement() {
    if (!this.announcement) {
      this.announcementQueue.length = 0;
      this.currentAnnouncement = null;
      this.announcementRemaining = 0;
      return;
    }
    const next = this.announcementQueue.shift();
    if (next) {
      this.renderAnnouncement(next);
      return;
    }
    this.currentAnnouncement = null;
    this.announcementRemaining = 0;
    this.announcement.classList.remove('visible');
    this.announcement.replaceChildren();
  }

  announce(title, detail = '', tone = 'neutral', duration = 2.8) {
    if (!this.announcement || !title) return false;
    const safeTone = ['friendly', 'hostile', 'warning', 'success'].includes(tone) ? tone : 'neutral';
    const item = {
      title: String(title).slice(0, 72),
      detail: String(detail || '').slice(0, 110),
      tone: safeTone,
      priority: this.announcementPriority(safeTone),
      duration: Math.max(1, Math.min(8, Number(duration) || 2.8)),
    };
    const key = item.title + '|' + item.detail;
    if (this.currentAnnouncement?.key === key || this.announcementQueue.some(queued => queued.key === key)) return false;
    item.key = key;
    if (!this.currentAnnouncement) {
      this.renderAnnouncement(item);
      return true;
    }
    if (this.announcementQueue.length >= this.maxAnnouncementQueue) {
      const lowestPriority = Math.min(...this.announcementQueue.map(queued => queued.priority));
      if (item.priority < lowestPriority) return false;
      const discardIndex = this.announcementQueue.findIndex(queued => queued.priority === lowestPriority);
      if (discardIndex >= 0) this.announcementQueue.splice(discardIndex, 1);
    }
    const insertAt = this.announcementQueue.findIndex(queued => queued.priority < item.priority);
    if (insertAt < 0) this.announcementQueue.push(item);
    else this.announcementQueue.splice(insertAt, 0, item);
    return true;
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
    if (this.currentAnnouncement && this.announcementRemaining > 0) {
      this.announcementRemaining -= delta;
      if (this.announcementRemaining <= 0) this.showNextAnnouncement();
    }
  }

  clear() {
    for (const entry of this.entries) entry.element.remove();
    this.entries.length = 0;
    this.announcementQueue.length = 0;
    this.currentAnnouncement = null;
    this.announcement?.classList.remove('visible');
    this.announcement?.replaceChildren();
    this.announcementRemaining = 0;
  }
}
