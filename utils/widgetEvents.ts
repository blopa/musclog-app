type Listener = () => void;

const listeners: Set<Listener> = new Set();
const resetListeners: Set<Listener> = new Set();

export const widgetEvents = {
  onReset(listener: Listener): () => void {
    resetListeners.add(listener);
    return () => {
      resetListeners.delete(listener);
    };
  },

  emitReset(): void {
    resetListeners.forEach((listener) => listener());
  },
  onNutritionWidgetUpdate(listener: Listener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  emitNutritionWidgetUpdate(): void {
    listeners.forEach((listener) => {
      try {
        listener();
      } catch (error) {
        console.error('Error in widget update listener:', error);
      }
    });
  },
};
