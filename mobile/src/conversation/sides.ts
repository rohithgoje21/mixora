/** The two people: `top` sits opposite (their half is upside down), `bottom` holds the phone. */
export type Side = 'top' | 'bottom';

export function otherSide(side: Side): Side {
  return side === 'top' ? 'bottom' : 'top';
}
