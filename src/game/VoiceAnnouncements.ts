/**
 * Supermarket PA Voice Announcement Engine (Web Speech API + PA chime + anti-overlap queue).
 */
class VoiceAnnouncementEngine {
  private lastSpokenAt = 0;
  private enabled = true;
  private soundEnabled = true;
  private onSubtitle?: (text: string) => void;

  public setHooks(onSubtitle: (text: string) => void) {
    this.onSubtitle = onSubtitle;
  }

  public setEnabled(voiceEnabled: boolean, masterSoundEnabled: boolean) {
    this.enabled = voiceEnabled;
    this.soundEnabled = masterSoundEnabled;
    if ((!voiceEnabled || !masterSoundEnabled) && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
  }

  public announce(text: string, force = false) {
    if (!this.enabled || !this.soundEnabled) return;
    const now = performance.now();
    // Prevent overlapping or spamming PA system
    if (!force && now - this.lastSpokenAt < 9000) return;
    this.lastSpokenAt = now;

    this.onSubtitle?.(text);

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.rate = 0.98;
        utter.pitch = 1.04;
        utter.volume = 0.85;
        window.speechSynthesis.speak(utter);
      } catch {
        // Headless or unsupported browsers still receive PA subtitle toast
      }
    }
  }
}

export const STORE_ANNOUNCEMENTS = [
  'Welcome to SUPER MART! Experience shopping like never before.',
  'Special festival discount on Fortune Cooking Oil and India Gate Basmati Rice!',
  'Fresh Kashmiri Apples and farm vegetables are stocked in our Produce department.',
  'Please visit our Artisan Bakery section for freshly baked breads and cakes.',
  'Earn 5 loyalty reward points on every 100 rupees spent at SUPER MART!',
  'Express Self-Checkout kiosks are open near the front billing zone.',
];

export const voiceAnnouncements = new VoiceAnnouncementEngine();
