import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import type { ResolvedItem } from '@platewise/shared';
import { Confirm, type ConfirmState } from './Confirm';

function makeItem(over: Partial<ResolvedItem> = {}): ResolvedItem {
  return {
    name: 'Test food',
    quantity: 100,
    unit: 'g',
    kcal: 200,
    protein_g: 10,
    carbs_g: 20,
    fat_g: 5,
    nova_group: 1,
    nova_source: 'database',
    food_group: 'other',
    assumed_quantity: false,
    estimated: false,
    confidence: 0.9,
    ...over,
  };
}

function renderConfirm(state: ConfirmState) {
  return render(
    <MemoryRouter initialEntries={[{ pathname: '/confirm', state }]}>
      <Routes>
        <Route path="/confirm" element={<Confirm />} />
        <Route path="/add" element={<div>add screen</div>} />
        <Route path="/day" element={<div>day view</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

const baseState = (items: ResolvedItem[]): ConfirmState => ({
  slot: 'lunch',
  text: 'a test meal',
  loggedAt: new Date().toISOString(),
  items,
});

describe('Confirm — totals and quantity math', () => {
  it('rounds the running total to the nearest 50', () => {
    renderConfirm(baseState([makeItem({ kcal: 130 }), makeItem({ name: 'Two', kcal: 95 })]));
    // 130 + 95 = 225 -> rounds to 250
    expect(screen.getByText(/around 250 kcal/i)).toBeInTheDocument();
  });

  it('recomputes an item and the total when its quantity changes', async () => {
    const user = userEvent.setup();
    renderConfirm(baseState([makeItem({ kcal: 200, quantity: 100 })])); // 2 kcal / unit
    expect(screen.getByText(/around 200 kcal/i)).toBeInTheDocument();

    await user.click(screen.getByLabelText(/edit quantity for test food/i));
    const input = screen.getByLabelText(/^quantity for test food/i);
    await user.clear(input);
    await user.type(input, '175');
    await user.tab();

    // 2 * 175 = 350
    expect(screen.getByText(/around 350 kcal/i)).toBeInTheDocument();
  });
});

describe('Confirm — assumed / estimated markers', () => {
  it('renders the assumed-quantity legend and the estimated marker', () => {
    renderConfirm(
      baseState([
        makeItem({ name: 'Rice', assumed_quantity: true }),
        makeItem({ name: 'Farofa', estimated: true, nova_source: 'llm' }),
      ]),
    );
    expect(screen.getByText(/dotted quantities were assumed/i)).toBeInTheDocument();
    expect(screen.getByText(/estimated · no match/i)).toBeInTheDocument();
  });

  it('omits the assumed legend when no quantity was assumed', () => {
    renderConfirm(baseState([makeItem({ assumed_quantity: false })]));
    expect(screen.queryByText(/dotted quantities were assumed/i)).not.toBeInTheDocument();
  });
});
