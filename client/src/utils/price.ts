export const priceText = (price: number | null) => (price === null ? 'See organizer' : price === 0 ? 'Free' : `$${price}`);
