const UNSPLASH = "https://images.unsplash.com/photo-";

export function imageUrl(id: string, width = 1200) {
  return `${UNSPLASH}${id}?auto=format&fit=crop&q=80&w=${width}`;
}

export const IMAGES = {
  faucet: {
    id: "1542013936693-884638332954",
    alt: "Person turning on a kitchen faucet to check a leak",
  },
  ladder: {
    id: "1482731215275-a1f151646268",
    alt: "Technician standing on a white ladder carrying out a home repair",
  },
  drill: {
    id: "1458829549177-e9a8f3db5b14",
    alt: "Cordless drill and tools used for home repairs",
  },
  grinder: {
    id: "1461938337379-4b537cd2db74",
    alt: "Skilled tradesman holding an angle grinder on a job site",
  },
  lamp: {
    id: "1529925640566-55b1fe9933a9",
    alt: "Pendant lamp hanging from the ceiling after an electrical fitting",
  },
  paint: {
    id: "1482867899247-e295efdd8c1a",
    alt: "Freshly painted white room with clean walls",
  },
  window: {
    id: "1505860422494-8782515c5341",
    alt: "Spotless clean glass window after a home cleaning service",
  },
  kitchen: {
    id: "1556912172-45b7abe8b7e1",
    alt: "Bright white kitchen with a table, ready for a home service visit",
  },
} as const;

export const FAQS = [
  {
    question: "How does Handigo work?",
    answer:
      "Post the job you need done, add your location and a few details, and verified local professionals send you offers with clear prices. You compare profiles, ratings and availability, then hire the one that fits.",
  },
  {
    question: "Are the professionals on Handigo verified?",
    answer:
      "Yes. Every professional is identity verified before they can send an offer, so you know who is coming to your home.",
  },
  {
    question: "How are prices decided?",
    answer:
      "Professionals set their own price for your job and explain their approach. You see the offer before you commit, so there are no surprises after the work starts.",
  },
  {
    question: "Do I have to accept an offer?",
    answer:
      "No. You can review every offer and only hire when one feels right. Messages and the accepted offer stay connected to the same job record.",
  },
  {
    question: "Can I trust the ratings and reviews?",
    answer:
      "Reviews on Handigo come from completed jobs, so a rating reflects real work done for real customers rather than claims a profile makes about itself.",
  },
  {
    question: "Which home services can I book?",
    answer:
      "You can find electricians, plumbers, AC repair technicians, cleaners, painters and handymen for everyday repairs and home upkeep.",
  },
  {
    question: "How do I join Handigo as a professional?",
    answer:
      "Create an account, complete identity verification, set your service area and start sending offers on jobs that match your skills.",
  },
] as const;
