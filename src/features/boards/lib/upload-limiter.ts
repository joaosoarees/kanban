export function createLimiter(max: number) {
  let active = 0;
  const queue: (() => void)[] = [];
  return {
    acquire: async () => {
      if (active < max) {
        active += 1;
        return;
      }
      await new Promise<void>((resolve) => {
        queue.push(resolve);
      });
    },
    release: () => {
      const next = queue.shift();
      if (next === undefined) {
        active -= 1;
        return;
      }
      next();
    },
  };
}
