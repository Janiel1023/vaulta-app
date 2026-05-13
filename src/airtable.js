const TOKEN = process.env.REACT_APP_AIRTABLE_TOKEN;
const BASE_ID = process.env.REACT_APP_AIRTABLE_BASE_ID;
const BASE_URL = `https://api.airtable.com/v0/${BASE_ID}`;

const headers = {
  Authorization: `Bearer ${TOKEN}`,
  'Content-Type': 'application/json',
};

export async function fetchItems() {
  const res = await fetch(`${BASE_URL}/Items?view=Grid%20view`, { headers });
  const data = await res.json();
  return data.records.map(r => ({
    id: r.id,
    name: r.fields['Item Name'] || '',
    brand: r.fields['Brand'] || '',
    size: r.fields['Size'] || '',
    colorway: r.fields['Colorway'] || '',
    sku: r.fields['SKU'] || '',
    price: r.fields['Selling Price'] || 0,
    cost: r.fields['Purchase Price / Cost'] || 0,
    location: r.fields['Location'] || '',
    status: (r.fields['Status'] || 'available').toLowerCase().replace(' ', '_'),
    condition: r.fields['Condition'] || 'New',
    notes: r.fields['Notes'] || '',
  }));
}

export async function updateItemStatus(id, status) {
  await fetch(`${BASE_URL}/Items/${id}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ fields: { Status: status } }),
  });
}

export async function updateItemLocation(id, location) {
  await fetch(`${BASE_URL}/Items/${id}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ fields: { Location: location } }),
  });
}