import { describe, expect, it } from "bun:test";
import { createLimiter } from "@/features/boards/lib/upload-limiter";

async function settle() {
  await new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

function track(acquiring: Promise<void>) {
  const state = { entered: false };
  const enter = async () => {
    await acquiring;
    state.entered = true;
  };
  void enter();
  return state;
}

describe("createLimiter", () => {
  it("should let up to the maximum in at once", async () => {
    const sut = createLimiter(2);

    const first = track(sut.acquire());
    const second = track(sut.acquire());
    await settle();

    expect([first.entered, second.entered]).toEqual([true, true]);
  });

  it("should hold the next one until a slot is released", async () => {
    const sut = createLimiter(1);
    await sut.acquire();

    const waiting = track(sut.acquire());
    await settle();
    const enteredBeforeRelease = waiting.entered;
    sut.release();
    await settle();

    expect([enteredBeforeRelease, waiting.entered]).toEqual([false, true]);
  });

  it("should let waiting ones in by arrival order", async () => {
    const sut = createLimiter(1);
    await sut.acquire();
    const order: string[] = [];
    void sut.acquire().then(() => order.push("first"));
    void sut.acquire().then(() => order.push("second"));

    sut.release();
    await settle();
    const afterOneRelease = [...order];
    sut.release();
    await settle();

    expect([afterOneRelease, order]).toEqual([["first"], ["first", "second"]]);
  });

  it("should free the slot when nobody is waiting", async () => {
    const sut = createLimiter(1);
    await sut.acquire();
    sut.release();

    const next = track(sut.acquire());
    await settle();

    expect(next.entered).toBe(true);
  });
});
