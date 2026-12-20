export type EventListener<T> = (payload: T) => void;

export interface EventBus<T> {
  emit(payload: T): void;
  subscribe(listener: EventListener<T>): () => void;
  clear(): void;
  listenerCount(): number;
}

export function createEventBus<T>(): EventBus<T> {
  const listeners = new Set<EventListener<T>>();

  return {
    emit(payload: T) {
      listeners.forEach((fn) => fn(payload));
    },
    subscribe(listener: EventListener<T>) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    clear() {
      listeners.clear();
    },
    listenerCount() {
      return listeners.size;
    },
  };
}
