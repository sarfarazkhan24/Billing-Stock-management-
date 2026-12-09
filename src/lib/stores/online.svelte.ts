import { browser } from '$app/environment';

class OnlineState {
  isOnline = $state(browser ? navigator.onLine : true);

  constructor() {
    if (browser) {
      window.addEventListener('online', () => {
        this.isOnline = true;
      });
      window.addEventListener('offline', () => {
        this.isOnline = false;
      });
    }
  }
}

export const onlineState = new OnlineState();
