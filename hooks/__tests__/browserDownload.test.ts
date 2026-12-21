import { downloadTextFile } from '@/utils/browserDownload';

describe('downloadTextFile', () => {
  it('clicks a download link for a blob of the content and releases the object URL', () => {
    const createObjectURL = jest.fn(() => 'blob:musclog-test');
    const revokeObjectURL = jest.fn();
    Object.assign(URL, { createObjectURL, revokeObjectURL });
    const clicks: { href: string; download: string }[] = [];
    const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement
    ) {
      clicks.push({ href: this.href, download: this.download });
    });

    downloadTextFile('plan.csv', 'a,b', 'text/csv');

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(clicks).toEqual([{ download: 'plan.csv', href: 'blob:musclog-test' }]);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:musclog-test');
    click.mockRestore();
  });
});
