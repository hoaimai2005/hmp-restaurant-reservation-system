import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { ClientHeader, Footer } from "@/components/common";
import type { Cart, ClientMenuItem, ClientStepPage, ReservationData } from "@/types";
import {
  clientStepRoutes,
  emptyReservation,
  initialDishes,
  pageFromPath,
  photos,
} from "./clientData";
import { ReservationPage } from "./ReservationPage";
import { MenuPage } from "./MenuPage";
import { ConfirmationPage } from "./ConfirmationPage";
import { PaymentPage } from "./PaymentPage";
import { ResultPage } from "./ResultPage";
import { MenuShowcasePage } from "./MenuShowcasePage";
import { AboutPage } from "./AboutPage";
import { ReviewsPage } from "./ReviewsPage";
import { ContactPage } from "./ContactPage";
import { LookupPage } from "./LookupPage";
import { clientApi } from "@/services/api";

const ACTIVE_BOOKING_STORAGE_KEY = "annam_active_booking_code";

function getTabFromPath(path: string): string {
  if (path.startsWith("/dat-ban") || path.startsWith("/booking")) return "booking";
  if (path.includes("thuc-don") || path.includes("menu")) return "menu";
  if (path.includes("gioi-thieu") || path.includes("about")) return "about";
  if (path.includes("danh-gia") || path.includes("reviews")) return "reviews";
  if (path.includes("lien-he") || path.includes("contact")) return "contact";
  if (path.includes("tra-cuu") || path.includes("lookup")) return "lookup";
  return "booking";
}

export function ClientPortalLayout() {
  const location = useLocation();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<string>(() => getTabFromPath(location.pathname));
  useEffect(() => {
    setActiveTab(getTabFromPath(location.pathname));
  }, [location.pathname]);

  const page = pageFromPath(location.pathname);
  const urlCode = new URLSearchParams(location.search).get("code") || "";
  const [data, setData] = useState<ReservationData>(emptyReservation);
  const [cart, setCart] = useState<Cart>({});
  const [reference, setReferenceState] = useState<string>(() => {
    if (urlCode) return urlCode.toUpperCase();
    try {
      return sessionStorage.getItem(ACTIVE_BOOKING_STORAGE_KEY) || "";
    } catch {
      return "";
    }
  });
  const [paymentMeta, setPaymentMeta] = useState<any>(null);
  const [dishes, setDishes] = useState<ClientMenuItem[]>(initialDishes);

  const setReference = useCallback((code: string) => {
    const clean = (code || "").trim().toUpperCase();
    setReferenceState(clean);
    try {
      if (clean) sessionStorage.setItem(ACTIVE_BOOKING_STORAGE_KEY, clean);
      else sessionStorage.removeItem(ACTIVE_BOOKING_STORAGE_KEY);
    } catch {
      // ignore storage unavailability
    }
  }, []);

  useEffect(() => {
    if (urlCode && urlCode.toUpperCase() !== reference) {
      setReference(urlCode);
    }
  }, [urlCode]);

  // Prevent landing on Step 3 (Confirm) without a selected table
  useEffect(() => {
    if (activeTab === "booking" && page === 3 && !data.tableNumericId) {
      navigate("/booking", { replace: true });
    }
  }, [activeTab, page, data.tableNumericId, navigate]);

  useEffect(() => {
    clientApi
      .getMenu()
      .then((res) => {
        if (res.success && res.menu?.length) {
          setDishes(
            res.menu.map((m: any, idx: number) => ({
              id: m.id,
              name: m.name,
              category: m.category || "Món ăn khác",
              price: m.price,
              description: m.description || "Hương vị truyền thống đậm đà của Cơm Niêu An Nam.",
              tag: idx < 4 ? "Đặc sản" : undefined,
              image: m.image_url || photos[idx % photos.length],
              is_available: m.is_available,
            }))
          );
        }
      })
      .catch(() => {});
  }, []);

  const go = useCallback(
    (p: ClientStepPage, bookingCodeOverride?: string) => {
      setActiveTab("booking");
      const activeCode = (bookingCodeOverride || reference || "").trim().toUpperCase();
      if (bookingCodeOverride) {
        setReference(bookingCodeOverride);
      }
      const base = clientStepRoutes[p];
      const target = (p === 4 || p === 5) && activeCode ? `${base}?code=${encodeURIComponent(activeCode)}` : base;
      navigate(target);
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [navigate, reference, setReference]
  );

  const handlePaymentSuccess = useCallback(
    (code: string) => {
      go(5, code);
    },
    [go]
  );

  const handleSelectTab = (tab: string) => {
    setActiveTab(tab);
    if (tab === "booking") navigate("/booking");
    else if (tab === "menu") navigate("/menu");
    else if (tab === "about") navigate("/about");
    else if (tab === "reviews") navigate("/reviews");
    else if (tab === "contact") navigate("/contact");
    else if (tab === "lookup") navigate("/lookup");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const restart = () => {
    setData(emptyReservation);
    setCart({});
    setPaymentMeta(null);
    setReference("");
    navigate("/booking");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="client-portal app" style={{ background: "#F8F6F3", minHeight: "100vh" }}>
      <ClientHeader activeTab={activeTab} onSelectTab={handleSelectTab} />

      {activeTab === "menu" && <MenuShowcasePage dishes={dishes} />}
      {activeTab === "about" && <AboutPage onBook={() => go(1)} />}
      {activeTab === "reviews" && <ReviewsPage />}
      {activeTab === "contact" && <ContactPage />}
      {activeTab === "lookup" && <LookupPage onBook={() => go(1)} />}

      {activeTab === "booking" && (
        <>
          {page === 1 && (
            <ReservationPage data={data} setData={setData} onContinue={() => go(2)} />
          )}
          {page === 2 && (
            <MenuPage cart={cart} setCart={setCart} dishes={dishes} go={go} />
          )}
          {page === 3 && (
            <ConfirmationPage
              data={data}
              cart={cart}
              dishes={dishes}
              go={go}
              setReference={setReference}
              setPaymentMeta={setPaymentMeta}
            />
          )}
          {page === 4 && (
            <PaymentPage
              data={data}
              cart={cart}
              dishes={dishes}
              reference={reference}
              paymentMeta={paymentMeta}
              go={go}
              succeed={handlePaymentSuccess}
            />
          )}
          {page === 5 && (
            <ResultPage
              data={data}
              cart={cart}
              dishes={dishes}
              reference={reference}
              restart={restart}
            />
          )}
        </>
      )}

      <Footer />
    </div>
  );
}

