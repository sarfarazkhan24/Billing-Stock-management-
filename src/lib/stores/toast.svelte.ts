export type ToastType = 'success' | 'error' | 'info';

export interface ToastItem {
  id: number;
  message: string;
  type: ToastType;
}

class ToastStore {
  items = $state<ToastItem[]>([]);
  private nextId = 1;

  show(message: string, type: ToastType = 'info', durationMs = 3000) {
    const id = this.nextId++;
    this.items = [...this.items, { id, message, type }];
    setTimeout(() => {
      this.dismiss(id);
    }, durationMs);
  }

  success(message: string) {
    this.show(message, 'success');
  }

  error(message: string) {
    this.show(message, 'error', 4500);
  }

  info(message: string) {
    this.show(message, 'info');
  }

  dismiss(id: number) {
    this.items = this.items.filter((t) => t.id !== id);
  }
}

export const toast = new ToastStore();
