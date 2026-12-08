"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Navbar from "@/components/Navbar";
import ProductCard from "@/components/ProductCard";
import ProductModal from "@/components/ProductModal";

const CATEGORIES = [
  { label: "All", value: "All" },
  { label: "Cakes", value: "Cakes" },
  { label: "Loaves", value: "Loaves" },
  { label: "Yoghurts", value: "Yoghurts" },
  { label: "Cupcakes", value: "Cupcakes" },
  { label: "Cookies", value: "Cookies" },
  { label: "Specials", value: "Specials" },
];
const FALLBACK_PRODUCTS = [
  // ── Cakes ──────────────────────────────────────────────────
  {
    _id: "cake-1kg",
    name: "1 Kg Cake",
    price: 4000,
    description: "Swiss Meringue Buttercream frosting on every cake. Choose vanilla, chocolate, or carrot cinnamon.",
    image: "/images/cake.jpeg",
    category: "Cakes",
    featured: true,
    options: ["Vanilla", "Chocolate", "Carrot Cinnamon"],
  },
  {
    _id: "cake-1-5kg",
    name: "1.5 Kg Cake",
    price: 6000,
    description: "Swiss Meringue Buttercream frosting. Perfect for family celebrations.",
    image: "/images/celebrationcake1.jpeg",
    category: "Cakes",
    featured: true,
    options: ["Vanilla", "Chocolate", "Carrot Cinnamon"],
  },
  {
    _id: "cake-2kg",
    name: "2 Kg Cake",
    price: 8000,
    description: "Swiss Meringue Buttercream frosting. Generous size for party events.",
    image: "/images/celebrationcake3a.jpeg",
    category: "Cakes",
    featured: true,
    options: ["Vanilla", "Chocolate", "Carrot Cinnamon"],
  },

  // ── Loaves ─────────────────────────────────────────────────
  {
    _id: "loaf-single",
    name: "Single Loaf",
    price: 1500,
    description: "Freshly baked single loaf. Five flavour options.",
    image: "/images/loaf1a.jpeg",
    category: "Loaves",
    featured: true,
    options: ["Vanilla", "Chocolate", "Chocolate Mint", "Carrot Cinnamon", "Banana"],
  },
  {
    _id: "loaf-double",
    name: "Double Loaf",
    price: 3000,
    description: "Freshly baked double loaf. Five flavour options.",
    image: "/images/loaf1b.jpeg",
    category: "Loaves",
    featured: true,
    options: ["Vanilla", "Chocolate", "Chocolate Mint", "Carrot Cinnamon", "Banana"],
  },

  // ── Yoghuts ────────────────────────────────────────────────
  {
    _id: "yoghut-sweetened",
    name: "Pro-biotic Sweetened Yoghurt",
    price: 500,
    description: "Fresh, smooth and creamy sweetened yoghurt. 500 per litre.",
    image: "/images/yoghut.jpeg",
    category: "Yoghurts",
    featured: true,
    options: ["1 Litre"],
  },
  {
    _id: "yoghut-unsweetened",
    name: "Pro-biotic Unsweetened Yoghurt",
    price: 500,
    description: "Pure, natural and healthy unsweetened yoghurt. 500 per litre.",
    image: "/images/yoghut.jpeg",
    category: "Yoghurts",
    featured: true,
    options: ["1 Litre"],
  },

  // ── Cupcakes ───────────────────────────────────────────────
  {
    _id: "cupcake-dozen",
    name: "Cupcakes – Dozen",
    price: 1800,
    description: "Butter cream frosted cupcakes, sold by the dozen (12 pcs).",
    image: "/images/cupcake1a.jpeg",
    category: "Cupcakes",
    featured: true,
    options: ["Classic", "Berry"],
  },

  // ── Cookies ────────────────────────────────────────────────
  {
    _id: "cookie-batch",
    name: "Cookies – Full Batch",
    price: 1800,
    description: "Chocolate chip or ginger. Crispy outside, chewy inside. Full batch.",
    image: "/images/cookies.jpeg",
    category: "Cookies",
    featured: false,
    options: ["Chocolate Chip", "Ginger"],
  },

  // ── Specials ───────────────────────────────────────────────
  {
    _id: "celebration-large",
    name: "Large Celebration Cake",
    price: 9000,
    description: "2 Kg cake. Rich cake filled with dried fruits and warm spices",
    image: "/images/celebrationcake3c.jpeg",
    category: "Specials",
    featured: true,
    options: ["Custom Theme"],
  },
  {
    _id: "fruit-cake",
    name: "Fruit Cake",
    price: 5000,
    description: "Rich, moist fruit cake packed with premium dried fruits. Great for celebrations and gifting.",
    image: "/images/fruitcake.jpeg",
    category: "Specials",
    featured: true,
    options: ["Rich Fruit"],
  },
];

export default function HomePage() {
  const [products, setProducts] = useState(FALLBACK_PRODUCTS);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("All");
  const [configuringProduct, setConfiguringProduct] = useState(null);

  useEffect(() => {
    async function loadDynamicCatalog() {
      try {
        const res = await fetch("/api/products");
        if (res.ok) {
          const data = await res.json();
          if (data.success && Array.isArray(data.data) && data.data.length > 0) {
            const dbProducts = data.data;

            // Merge Supabase database prices and availability with customizer metadata
            const merged = FALLBACK_PRODUCTS.map((fallback) => {
              const matched = dbProducts.find((p) =>
                p.name.toLowerCase().trim() === fallback.name.toLowerCase().trim()
              );
              if (matched) {
                return {
                  ...fallback,
                  _id: matched.id,
                  id: matched.id,
                  price: Number(matched.price),
                  available: matched.available ?? true,
                  featured: matched.featured ?? fallback.featured,
                };
              }
              return fallback;
            });

            // Append any new products added to the database by the owner
            const existingNames = new Set(merged.map((m) => m.name.toLowerCase().trim()));
            for (const p of dbProducts) {
              const normalizedName = p.name.toLowerCase().trim();
              if (existingNames.has(normalizedName)) continue;

              const category = p.category.endsWith("s") ? p.category : `${p.category}s`;
              merged.push({
                _id: p.id,
                id: p.id,
                name: p.name,
                price: Number(p.price),
                description: p.description,
                image: p.image || "/images/placeholder.jpg",
                category,
                featured: Boolean(p.featured),
                available: p.available ?? true,
                options: p.options || [],
              });
              existingNames.add(normalizedName);
            }

            setProducts(merged);
            return;
          }
        }
      } catch (err) {
        console.warn("Using fallback catalog due to fetch error:", err);
      } finally {
        setLoading(false);
      }
      setProducts(FALLBACK_PRODUCTS);
    }

    loadDynamicCatalog();
  }, []);

  const visible =
    activeTab === "All"
      ? products
      : products.filter((p) => p.category === activeTab);

  return (
    <div className="min-h-screen bg-[#FDF8F0]">
      <Navbar />

      {/* Hero */}
      <section className="bg-[#6B3F1F] text-white py-16 px-4">
        <div className="max-w-6xl mx-auto grid gap-8 lg:grid-cols-[1.05fr_0.95fr] items-center">
          <div className="text-center lg:text-left">
            <p className="text-[#D4A843] text-sm font-semibold uppercase tracking-widest mb-3">
              Freshly Baked Daily
            </p>
            <h1 className="font-serif text-5xl md:text-6xl font-bold mb-4 leading-tight">
              Tea-rific Treats Bakery
            </h1>
            <p className="text-[#F2E0D0] text-lg max-w-xl mx-auto lg:mx-0 mb-2">
              Artisan cakes, loaves, yoghuts, cupcakes & cookies — order online and pay securely with M-Pesa.
            </p>
            <p className="text-[#D4A843] text-sm mt-3">
              📞 0720 216 244 &nbsp;·&nbsp; Orders 24 hrs in advance &nbsp;·&nbsp; 50% deposit required
            </p>
            <div className="mt-6 flex flex-wrap justify-center lg:justify-start gap-3">
              <a href="#menu" className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-[#6B3F1F] transition hover:bg-[#F2E0D0]">
                View Menu
              </a>
              <a href="/checkout" className="rounded-full border border-[#D4A843] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#7E4A23]">
                Order Now
              </a>
            </div>
          </div>

          <div id="menu" className="overflow-hidden rounded-[2rem] border border-[#D4A843]/40 shadow-xl">
            <Image
              src="/images/Backery0.jpeg"
              alt="Tea-rific Treat Bakery menu"
              width={1200}
              height={800}
              priority
              className="h-full w-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Category tabs */}
      <div className="bg-white border-b border-[#F2E0D0] sticky top-16 z-40">
        <div className="max-w-6xl mx-auto px-4 flex gap-2 overflow-x-auto py-3 scrollbar-hide">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.value}
              onClick={() => setActiveTab(cat.value)}
              className={`flex-shrink-0 px-5 py-2 rounded-full text-sm font-semibold transition-all ${
                activeTab === cat.value
                  ? "bg-[#6B3F1F] text-white"
                  : "bg-[#FDF8F0] text-gray-600 hover:bg-[#F2E0D0]"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Products */}
      <main className="max-w-6xl mx-auto px-4 py-12">
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="card animate-pulse">
                <div className="w-full h-48 bg-gray-100" />
                <div className="p-4 space-y-3">
                  <div className="h-3 bg-gray-100 rounded w-1/3" />
                  <div className="h-5 bg-gray-100 rounded w-2/3" />
                  <div className="h-3 bg-gray-100 rounded w-full" />
                  <div className="h-3 bg-gray-100 rounded w-4/5" />
                </div>
              </div>
            ))}
          </div>
        ) : visible.length === 0 ? (
          <div className="text-center py-24 text-gray-400">
            <p className="text-5xl mb-4">🧁</p>
            <p className="text-lg font-semibold">No items in this category yet.</p>
            <p className="text-sm mt-2">Check back soon!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {visible.map((product) => (
              <ProductCard
                key={product._id}
                product={product}
                onConfigure={setConfiguringProduct}
              />
            ))}
          </div>
        )}

        {/* Product configuration modal */}
        {configuringProduct && (
          <ProductModal
            product={configuringProduct}
            onClose={() => setConfiguringProduct(null)}
          />
        )}

        {/* Terms notice */}
        <div className="mt-16 bg-[#FDF8F0] border border-[#D4A843] rounded-2xl p-6 text-center">
          <h3 className="font-serif text-lg font-bold text-[#6B3F1F] mb-2">Terms & Conditions</h3>
          <p className="text-gray-600 text-sm">
            For the best experience, please order <strong>24 hours in advance</strong> with a{" "}
            <strong>50% deposit</strong>. Extra charges apply for additional items and delivery.
          </p>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#F2E0D0] py-8 text-center text-sm text-gray-400 bg-white">
        <p className="font-serif text-[#6B3F1F] font-bold text-lg mb-1">Tea-rific Treats Bakery</p>
        <p>📞 <a href="tel:0720216244" className="hover:underline">0720 216 244</a></p>
        <p className="mt-1">✉️ <a href="mailto:tearifictreats@gmail.com" className="hover:underline">tearifictreatsbakery@gmail.com</a></p>
        <p className="mt-2">© {new Date().getFullYear()} Tea-rific Treats Bakery. Made with ♥ in Nairobi.</p>
      </footer>
    </div>
  );
}
