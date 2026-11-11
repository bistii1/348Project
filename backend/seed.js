async function seedIfEmpty(db) {
  const roommatesCol = db.collection("roommates");
  const categoriesCol = db.collection("categories");
  const fridgesCol = db.collection("fridges");
  const itemsCol = db.collection("items");

  if ((await roommatesCol.countDocuments()) === 0) {
    await roommatesCol.insertMany([
      { name: "Priya Shah", email: "priya@apartment.com" },
      { name: "Luis Ortega", email: "luis@apartment.com" },
      { name: "Hannah Kim", email: "hannah@apartment.com" },
      { name: "Devin Brooks", email: "devin@apartment.com" },
    ]);
    console.log("Seeded roommates");
  }

  if ((await categoriesCol.countDocuments()) === 0) {
    await categoriesCol.insertMany([
      { name: "Dairy" },
      { name: "Produce" },
      { name: "Leftovers" },
      { name: "Drinks" },
      { name: "Snacks" },
      { name: "Condiments" },
    ]);
    console.log("Seeded categories");
  }

  if ((await fridgesCol.countDocuments()) === 0) {
    await fridgesCol.insertMany([
      { name: "Kitchen fridge", location: "Shared kitchen" },
      { name: "Mini fridge", location: "Devin's room" },
    ]);
    console.log("Seeded fridges");
  }

  if ((await itemsCol.countDocuments()) === 0) {
    const roommates = await roommatesCol.find().toArray();
    const categories = await categoriesCol.find().toArray();
    const fridges = await fridgesCol.find().toArray();
    const roommate = Object.fromEntries(roommates.map((r) => [r.name, r._id]));
    const category = Object.fromEntries(categories.map((c) => [c.name, c._id]));
    const fridge = Object.fromEntries(fridges.map((f) => [f.name, f._id]));

    await itemsCol.insertMany([
      {
        name: "Greek yogurt",
        roommateId: roommate["Priya Shah"],
        categoryId: category["Dairy"],
        fridgeId: fridge["Kitchen fridge"],
        quantity: 2,
        addedDate: "2026-11-04",
        expiresOn: "2026-11-12",
        status: "in-fridge",
        notes: "Don't eat the honey one.",
      },
      {
        name: "Oat milk",
        roommateId: roommate["Luis Ortega"],
        categoryId: category["Drinks"],
        fridgeId: fridge["Kitchen fridge"],
        quantity: 1,
        addedDate: "2026-10-28",
        expiresOn: "2026-11-08",
        status: "expired",
        notes: "Opened last week.",
      },
      {
        name: "Pad thai leftovers",
        roommateId: roommate["Hannah Kim"],
        categoryId: category["Leftovers"],
        fridgeId: fridge["Kitchen fridge"],
        quantity: 1,
        addedDate: "2026-11-09",
        expiresOn: "2026-11-12",
        status: "eaten",
        notes: "Hannah's takeout from Thai Palace.",
      },
      {
        name: "Spinach",
        roommateId: roommate["Priya Shah"],
        categoryId: category["Produce"],
        fridgeId: fridge["Kitchen fridge"],
        quantity: 1,
        addedDate: "2026-11-06",
        expiresOn: "2026-11-11",
        status: "trashed",
        notes: "Slimy. Tossed it.",
      },
      {
        name: "Hot sauce",
        roommateId: roommate["Devin Brooks"],
        categoryId: category["Condiments"],
        fridgeId: fridge["Mini fridge"],
        quantity: 1,
        addedDate: "2026-09-15",
        expiresOn: "2027-03-01",
        status: "in-fridge",
        notes: "Communal, but Devin bought it.",
      },
      {
        name: "String cheese",
        roommateId: roommate["Devin Brooks"],
        categoryId: category["Snacks"],
        fridgeId: fridge["Mini fridge"],
        quantity: 6,
        addedDate: "2026-11-08",
        expiresOn: "2026-11-22",
        status: "in-fridge",
        notes: "Count them before you take one.",
      },
      {
        name: "Kimchi",
        roommateId: roommate["Hannah Kim"],
        categoryId: category["Produce"],
        fridgeId: fridge["Kitchen fridge"],
        quantity: 1,
        addedDate: "2026-10-20",
        expiresOn: "2026-12-20",
        status: "in-fridge",
        notes: "Hannah's jar. Please ask.",
      },
      {
        name: "Leftover pizza",
        roommateId: roommate["Luis Ortega"],
        categoryId: category["Leftovers"],
        fridgeId: fridge["Kitchen fridge"],
        quantity: 3,
        addedDate: "2026-11-10",
        expiresOn: "2026-11-13",
        status: "eaten",
        notes: "Two slices claimed by Priya.",
      },
    ]);
    console.log("Seeded fridge items");
  }
}

module.exports = { seedIfEmpty };
