import { SignedUrls } from '../../../../src/untitled/services/signed-urls';

const WAIT_MS = 30_000;
const urlOf = (file: string) => `https://site.test/${file}?token=fake`;

describe('SignedUrls', () => {
  let urls: SignedUrls;

  beforeEach(() => {
    jest.useFakeTimers();
    urls = new SignedUrls();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  /** Tells a wait that is still pending from one that ended with null. */
  function watch(wait: Promise<string | null>) {
    const onEnd = jest.fn<void, [string | null]>();
    void wait.then(onEnd);
    return onEnd;
  }

  it('should know no file at first', () => {
    expect(urls.has('one.mp3')).toBe(false);
  });

  it('should answer at once with a file that was already signed', async () => {
    urls.add('one.mp3', urlOf('one.mp3'));

    expect(urls.has('one.mp3')).toBe(true);
    await expect(urls.waitFor('one.mp3')).resolves.toBe(urlOf('one.mp3'));
    expect(jest.getTimerCount()).toBe(0);
  });

  it('should answer when the file is signed during the wait', async () => {
    const wait = urls.waitFor('one.mp3');
    await jest.advanceTimersByTimeAsync(WAIT_MS - 1);
    urls.add('one.mp3', urlOf('one.mp3'));

    await expect(wait).resolves.toBe(urlOf('one.mp3'));
    expect(jest.getTimerCount()).toBe(0);
  });

  it('should never answer with the file of another track', async () => {
    urls.add('before.mp3', urlOf('before.mp3'));
    const onEnd = watch(urls.waitFor('one.mp3'));
    urls.add('next.mp3', urlOf('next.mp3'));
    await jest.advanceTimersByTimeAsync(WAIT_MS - 1);

    expect(onEnd).not.toHaveBeenCalled();

    await jest.advanceTimersByTimeAsync(1);

    expect(onEnd).toHaveBeenCalledWith(null);
  });

  it('should not let another file extend the wait', async () => {
    const onEnd = watch(urls.waitFor('one.mp3'));
    await jest.advanceTimersByTimeAsync(WAIT_MS - 1);
    urls.add('next.mp3', urlOf('next.mp3'));
    await jest.advanceTimersByTimeAsync(1);

    expect(onEnd).toHaveBeenCalledWith(null);
  });

  it('should keep another file that arrives during a wait', async () => {
    const wait = urls.waitFor('one.mp3');
    urls.add('next.mp3', urlOf('next.mp3'));
    urls.add('one.mp3', urlOf('one.mp3'));

    await expect(wait).resolves.toBe(urlOf('one.mp3'));
    await expect(urls.waitFor('next.mp3')).resolves.toBe(urlOf('next.mp3'));
  });

  it('should keep a file that arrives after its wait ended', async () => {
    const wait = urls.waitFor('one.mp3');
    await jest.advanceTimersByTimeAsync(WAIT_MS);
    await expect(wait).resolves.toBeNull();

    urls.add('one.mp3', urlOf('one.mp3'));

    await expect(urls.waitFor('one.mp3')).resolves.toBe(urlOf('one.mp3'));
  });

  it('should keep the newest URL of a file signed again', async () => {
    urls.add('one.mp3', urlOf('one.mp3'));
    urls.add('one.mp3', `${urlOf('one.mp3')}-2`);

    await expect(urls.waitFor('one.mp3')).resolves.toBe(
      `${urlOf('one.mp3')}-2`,
    );
  });

  it('should accept another time limit', async () => {
    const onEnd = watch(urls.waitFor('one.mp3', 50));
    await jest.advanceTimersByTimeAsync(50);

    expect(onEnd).toHaveBeenCalledWith(null);
  });
});
