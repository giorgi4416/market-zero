import mongoose from 'mongoose';

const { Schema } = mongoose;
const Mixed = Schema.Types.Mixed;
const options = { versionKey: false };

/** World content only. There is no player, save or progress model: game state lives in the browser tab. */
const DistrictSchema = new Schema(
  { key: { type: String, unique: true }, name: String, description: String, color: String, incomeLevel: Number, weekday: [Number], affinity: Mixed, zone: Mixed },
  options
);

const PropertySchema = new Schema(
  {
    key: { type: String, unique: true },
    district: String,
    name: String,
    price: Number,
    size: Number,
    gridW: Number,
    gridH: Number,
    footTraffic: Number,
    visibility: Number,
    upkeep: Number,
    x: Number,
    y: Number,
    note: String,
  },
  options
);

const BusinessTypeSchema = new Schema(
  {
    key: { type: String, unique: true },
    name: String,
    tagline: String,
    color: String,
    categoryRate: Number,
    conversion: Number,
    itemsPerBuyer: Number,
    elasticity: Number,
    seated: Boolean,
    takeaway: Number,
    specialist: String,
    required: Mixed,
    stock: Mixed,
    products: Mixed,
  },
  options
);

const FurnitureSchema = new Schema(
  { key: { type: String, unique: true }, name: String, category: String, cost: Number, energy: Number, for: [String], effects: Mixed, sprite: String, color: String, description: String },
  options
);

const SupplierSchema = new Schema(
  { key: { type: String, unique: true }, name: String, for: [String], priceFactor: Number, quality: Number, note: String },
  options
);

const CompetitorSchema = new Schema(
  { key: { type: String, unique: true }, name: String, type: String, district: String, x: Number, y: Number, reputation: Number, appeal: Number, priceRatio: Number, famous: Boolean },
  options
);

export const District = mongoose.models.District || mongoose.model('District', DistrictSchema);
export const Property = mongoose.models.Property || mongoose.model('Property', PropertySchema);
export const BusinessType = mongoose.models.BusinessType || mongoose.model('BusinessType', BusinessTypeSchema);
export const Furniture = mongoose.models.Furniture || mongoose.model('Furniture', FurnitureSchema);
export const Supplier = mongoose.models.Supplier || mongoose.model('Supplier', SupplierSchema);
export const Competitor = mongoose.models.Competitor || mongoose.model('Competitor', CompetitorSchema);

/** World collection name → model and the matching key in WORLD. */
export const WORLD_MODELS = {
  districts: District,
  properties: Property,
  businessTypes: BusinessType,
  furniture: Furniture,
  suppliers: Supplier,
  competitors: Competitor,
};
