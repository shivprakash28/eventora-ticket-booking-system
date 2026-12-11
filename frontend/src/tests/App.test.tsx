import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from '../App';

describe('Eventora frontend smoke test', () => {
  it('renders the brand heading and tagline', () => {
    render(<App />);
    expect(screen.getByText('Eventora')).toBeInTheDocument();
    expect(
      screen.getByText('Discover experiences. Book effortlessly.')
    ).toBeInTheDocument();
  });
});
