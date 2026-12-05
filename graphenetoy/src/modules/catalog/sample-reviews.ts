// PLACEHOLDER parent reviews for the landing page and product pages, until real, verified
// reviews exist (reviews are a policy-gated extension, TSE-DB-001 §12). These are written
// for layout only and must be replaced with genuine customer reviews before launch:
// publishing invented reviews as real ones misleads customers.

export type SampleReview = {
  id: string;
  toyId: string;
  parent: string;
  city: string;
  childAge: string;
  rating: 1 | 2 | 3 | 4 | 5;
  quote: string;
};

export const SAMPLE_REVIEWS: SampleReview[] = [
  { id: "r1", toyId: "circuit-kit", parent: "Ananya Iyer", city: "Pune", childAge: "10", rating: 5, quote: "She built a blinking LED badge on day one and hasn't stopped tinkering since." },
  { id: "r2", toyId: "train-track", parent: "Rohit Sharma", city: "Jaipur", childAge: "4", rating: 5, quote: "Solid wood, smooth joins. Our living room is now a railway junction, happily." },
  { id: "r3", toyId: "fox-plush", parent: "Meera Nair", city: "Kochi", childAge: "2", rating: 5, quote: "So soft. The fox goes everywhere with him, even to the doctor." },
  { id: "r4", toyId: "number-blocks", parent: "Farhan Qureshi", city: "Lucknow", childAge: "3", rating: 4, quote: "Counting turned into a game. Bright paint and no rough edges." },
  { id: "r5", toyId: "pachisi", parent: "Kavya Rao", city: "Mysuru", childAge: "11", rating: 5, quote: "Our Sunday family game now. Grandma wins every time and loves it." },
  { id: "r6", toyId: "pastel-box", parent: "Ishaan Bose", city: "Kolkata", childAge: "7", rating: 5, quote: "Rich colours that blend well. The fridge is full of art again." },
  { id: "r7", toyId: "balance-bike", parent: "Priya Menon", city: "Bengaluru", childAge: "3", rating: 5, quote: "Balanced in a week, then moved straight to a pedal bike. Worth it." },
  { id: "r8", toyId: "retro-robot", parent: "Arjun Pillai", city: "Chennai", childAge: "6", rating: 4, quote: "Wind it up and the whole family stops to watch it march. Charming." },
  { id: "r9", toyId: "circuit-kit", parent: "Sneha Reddy", city: "Hyderabad", childAge: "12", rating: 5, quote: "Clear guide, real parts. Better than any screen time we've tried." },
  { id: "r10", toyId: "train-track", parent: "Vikram Jain", city: "Indore", childAge: "5", rating: 4, quote: "Pieces click together easily, and the bridge is his favourite bit." },
  { id: "r11", toyId: "fox-plush", parent: "Nisha Kapoor", city: "Delhi", childAge: "1", rating: 5, quote: "Washed it twice and it still looks new. Bedtime is easier now." },
  { id: "r12", toyId: "number-blocks", parent: "Rahul Patel", city: "Surat", childAge: "4", rating: 5, quote: "She stacks, sorts and counts for ages. Great for quiet afternoons." },
  { id: "r13", toyId: "pachisi", parent: "Aditi Verma", city: "Bhopal", childAge: "9", rating: 5, quote: "Beautiful board. The kids learned strategy without noticing." },
  { id: "r14", toyId: "pastel-box", parent: "Zoya Khan", city: "Mumbai", childAge: "8", rating: 4, quote: "Lovely set for little hands. The case keeps every colour tidy." },
  { id: "r15", toyId: "balance-bike", parent: "Karan Gill", city: "Chandigarh", childAge: "2", rating: 5, quote: "Light enough for him to carry. Park trips are his favourite now." },
  { id: "r16", toyId: "retro-robot", parent: "Tara D'Souza", city: "Goa", childAge: "7", rating: 5, quote: "A gift that felt special. Sturdy tin and a proper wind-up key." },
];

export function reviewsForToy(toyId: string): SampleReview[] {
  return SAMPLE_REVIEWS.filter((review) => review.toyId === toyId);
}
