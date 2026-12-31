import { render, screen } from '@testing-library/react';

import { LinkedText } from '@/components/website/LinkedText';

describe('LinkedText', () => {
  it('turns an address into a link and leaves the full stop outside it', () => {
    const { container } = render(
      <LinkedText text="Delete it at https://cloud.musclog.app/delete-account. Then it is gone." />
    );

    expect(screen.getByRole('link').getAttribute('href')).toBe(
      'https://cloud.musclog.app/delete-account'
    );
    expect(container.textContent).toBe(
      'Delete it at https://cloud.musclog.app/delete-account. Then it is gone.'
    );
  });

  it('shows text without an address as it is', () => {
    render(<LinkedText text="Nothing to click here." />);

    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByText('Nothing to click here.')).toBeTruthy();
  });
});
