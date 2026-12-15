import type { BudgetConfig, PaymentMethod, Transaction } from "../types/finance";

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

export function toLocalIsoDate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function dateDaysAgo(today: Date, daysAgo: number): string {
  const copy = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  copy.setDate(copy.getDate() - daysAgo);
  return toLocalIsoDate(copy);
}

function monthDay(today: Date, monthOffset: number, day: number): string {
  const target = new Date(today.getFullYear(), today.getMonth() + monthOffset, 1);
  const maxDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  const clampedDay = Math.min(day, maxDay);
  const candidate = new Date(target.getFullYear(), target.getMonth(), clampedDay);
  if (monthOffset === 0 && candidate > today) {
    return toLocalIsoDate(today);
  }
  return toLocalIsoDate(candidate);
}

export const DEFAULT_BUDGET_CONFIG: BudgetConfig = {
  dailyLimit: 1200,
  monthlyLimit: 38000,
  categoryLimits: {
    food: 9000,
    bills: 15500,
    travel: 3500,
    shopping: 4500,
    education: 3000,
    health: 1500,
    other: 1000,
  },
};

export function createDemoTransactions(referenceDate: Date = new Date()): Transaction[] {
  const nowIso = referenceDate.toISOString();
  const currentDay = referenceDate.getDate();

  const entries: Array<Omit<Transaction, "id" | "isDemo" | "createdAt">> = [
    // Current month income
    {
      date: monthDay(referenceDate, 0, 1),
      type: "income",
      category: "salary",
      paymentMethod: "bank" as PaymentMethod,
      description: "Monthly Net Salary (Sample)",
      amount: 62000,
    },
    ...(currentDay >= 8
      ? [
          {
            date: monthDay(referenceDate, 0, Math.min(8, currentDay)),
            type: "income" as const,
            category: "freelance" as const,
            paymentMethod: "upi" as PaymentMethod,
            description: "UI Tutoring Session (Sample)",
            amount: 6500,
          },
        ]
      : []),

    // Current month fixed bills
    {
      date: monthDay(referenceDate, 0, 1),
      type: "expense",
      category: "bills",
      paymentMethod: "bank",
      description: "Shared Flat Rent",
      amount: 13500,
    },
    {
      date: monthDay(referenceDate, 0, Math.min(3, currentDay)),
      type: "expense",
      category: "bills",
      paymentMethod: "upi",
      description: "Fiber Broadband & Mobile Plan",
      amount: 1499,
    },

    // Recent variable expenses relative to today
    {
      date: dateDaysAgo(referenceDate, 0),
      type: "expense",
      category: "food",
      paymentMethod: "upi",
      description: "Neighborhood Cafe Lunch & Cold Coffee",
      amount: 420,
    },
    {
      date: dateDaysAgo(referenceDate, 0),
      type: "expense",
      category: "travel",
      paymentMethod: "wallet",
      description: "Metro Smart Card Recharge",
      amount: 350,
    },
    {
      date: dateDaysAgo(referenceDate, 1),
      type: "expense",
      category: "food",
      paymentMethod: "upi",
      description: "Weekly Supermarket Groceries",
      amount: 1850,
    },
    {
      date: dateDaysAgo(referenceDate, 2),
      type: "expense",
      category: "shopping",
      paymentMethod: "card",
      description: "Wireless Mouse & Desk Lamp",
      amount: 2950,
    },
    {
      date: dateDaysAgo(referenceDate, 2),
      type: "expense",
      category: "food",
      paymentMethod: "upi",
      description: "Weekend Dinner with Friends",
      amount: 1380,
    },
    {
      date: dateDaysAgo(referenceDate, 3),
      type: "expense",
      category: "education",
      paymentMethod: "card",
      description: "Online Data Analytics Course Module",
      amount: 1999,
    },
    {
      date: dateDaysAgo(referenceDate, 4),
      type: "expense",
      category: "food",
      paymentMethod: "upi",
      description: "Quick Takeout Bowl & Fresh Juice",
      amount: 480,
    },
    {
      date: dateDaysAgo(referenceDate, 5),
      type: "expense",
      category: "health",
      paymentMethod: "card",
      description: "Pharmacy & Monthly Gym Membership",
      amount: 1650,
    },
    {
      date: dateDaysAgo(referenceDate, 6),
      type: "expense",
      category: "travel",
      paymentMethod: "upi",
      description: "Late Evening Cab Ride Home",
      amount: 540,
    },
    {
      date: dateDaysAgo(referenceDate, 7),
      type: "expense",
      category: "food",
      paymentMethod: "upi",
      description: "Fresh Produce & Pantry Staples",
      amount: 1620,
    },
    {
      date: dateDaysAgo(referenceDate, 8),
      type: "expense",
      category: "shopping",
      paymentMethod: "card",
      description: "Running Socks & Winter Hoodie",
      amount: 2690,
    },
    {
      date: dateDaysAgo(referenceDate, 10),
      type: "expense",
      category: "food",
      paymentMethod: "cash",
      description: "Coffee Shop Study Session & Snack",
      amount: 360,
    },
    {
      date: dateDaysAgo(referenceDate, 11),
      type: "expense",
      category: "other",
      paymentMethod: "card",
      description: "Cloud Storage & Music Subscription",
      amount: 349,
    },
    {
      date: dateDaysAgo(referenceDate, 12),
      type: "expense",
      category: "travel",
      paymentMethod: "upi",
      description: "Intercity Train Ticket",
      amount: 680,
    },

    // Previous month entries for historical comparison & trend detection
    {
      date: monthDay(referenceDate, -1, 1),
      type: "income",
      category: "salary",
      paymentMethod: "bank",
      description: "Monthly Net Salary (Sample)",
      amount: 62000,
    },
    {
      date: monthDay(referenceDate, -1, 1),
      type: "expense",
      category: "bills",
      paymentMethod: "bank",
      description: "Shared Flat Rent",
      amount: 13500,
    },
    {
      date: monthDay(referenceDate, -1, 4),
      type: "expense",
      category: "bills",
      paymentMethod: "upi",
      description: "Fiber Broadband & Mobile Plan",
      amount: 1499,
    },
    {
      date: monthDay(referenceDate, -1, 6),
      type: "expense",
      category: "food",
      paymentMethod: "upi",
      description: "Weekly Supermarket Groceries",
      amount: 1580,
    },
    {
      date: monthDay(referenceDate, -1, 10),
      type: "expense",
      category: "travel",
      paymentMethod: "wallet",
      description: "Monthly Metro & Bus Pass",
      amount: 1200,
    },
    {
      date: monthDay(referenceDate, -1, 14),
      type: "expense",
      category: "food",
      paymentMethod: "upi",
      description: "Groceries & Meal Prep Supplies",
      amount: 1790,
    },
    {
      date: monthDay(referenceDate, -1, 17),
      type: "expense",
      category: "education",
      paymentMethod: "card",
      description: "Technical Reference E-Book",
      amount: 799,
    },
    {
      date: monthDay(referenceDate, -1, 20),
      type: "expense",
      category: "health",
      paymentMethod: "card",
      description: "Monthly Gym Membership",
      amount: 1200,
    },
    {
      date: monthDay(referenceDate, -1, 23),
      type: "expense",
      category: "shopping",
      paymentMethod: "upi",
      description: "Notebook & USB-C Cable",
      amount: 950,
    },
    {
      date: monthDay(referenceDate, -1, 26),
      type: "expense",
      category: "food",
      paymentMethod: "upi",
      description: "Groceries & Filter Coffee Pack",
      amount: 1420,
    },
  ];

  return entries
    .map((entry, idx) => ({
      ...entry,
      id: `demo-tx-${idx + 1}`,
      isDemo: true,
      createdAt: nowIso,
    }))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}
