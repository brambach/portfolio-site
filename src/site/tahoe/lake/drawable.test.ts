import { afterEach, expect, test, vi } from 'vitest';
import { drawable } from './landscape';

afterEach(() => vi.restoreAllMocks());

/** A one pixel canvas that comes back with this much ink on it. */
function canvas(alpha: number) {
  const drawImage = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    drawImage, getImageData: () => ({ data: [0, 0, 0, alpha] }),
  } as unknown as RenderingContext);
  return drawImage;
}
const picture = (complete: boolean, naturalWidth: number) => ({ complete, naturalWidth }) as HTMLImageElement;

test('a picture that draws is ready', () => {
  canvas(255);
  expect(drawable(picture(true, 1586))).toBe(true);
});

/* WebKit, on every first visit: the scroll light had asked for a decode() of the same picture, and until that was done
   it drew nothing. The hero was cut from it anyway, and came out as a black lake with no mountains. */
test('one that says it is complete and draws nothing is not', () => {
  canvas(0);
  expect(drawable(picture(true, 1586))).toBe(false);
});

test('one that has not arrived is not even tried', () => {
  const drawn = canvas(255);
  expect(drawable(picture(false, 0))).toBe(false);
  expect(drawable(picture(true, 0))).toBe(false);
  expect(drawn).not.toHaveBeenCalled();
});
