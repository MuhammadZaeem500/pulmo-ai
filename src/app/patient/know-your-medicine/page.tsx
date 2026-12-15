"use client";

"use client";

import { useState } from "react";
import MedicineShapeCard from "@/components/common/MedicineShapeCard";
import MedicineColorCard from "@/components/common/MedicineColorCard";
import { Circle, Pill, Tablet, Disc, Loader2 } from "lucide-react";
import api from "@/services/api";
import { useLocale } from "@/components/providers/LocaleProvider";
import { useToast } from "@/hooks/useToast";

interface MedicineIdentificationResult {
  id?: string;
  name?: string;
  genericName?: string;
  color?: string;
  shape?: string;
  dosage?: string;
  purpose?: string;
  description?: string;
  warnings?: string;
  manufacturer?: string;
  imprint?: string;
}

export default function KnowYourMedicinePage() {
  const { t } = useLocale();
  const toast = useToast();
  const [selectedShape, setSelectedShape] = useState(t("roundTablet", "Round Tablet"));
  const [selectedColor, setSelectedColor] = useState(t("white", "White"));
  const [imprint, setImprint] = useState("");
  
  const [results, setResults] = useState<MedicineIdentificationResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  const shapes = [
    { label: t("roundTablet", "Round Tablet"), icon: Circle },
    { label: t("ovalTablet", "Oval Tablet"), icon: Pill },
    { label: t("capsule", "Capsule"), icon: Tablet },
    { label: t("oblongTablet", "Oblong Tablet"), icon: Pill },
    { label: t("softgel", "Softgel"), icon: Disc },
  ];

  const colors = [
    { label: t("white", "White"), colorBg: "border border-gray-200 bg-white" },
    { label: t("yellow", "Yellow"), colorBg: "bg-yellow-300" },
    { label: t("blue", "Blue"), colorBg: "bg-blue-400" },
    { label: t("red", "Red"), colorBg: "bg-rose-400" },
    { label: t("green", "Green"), colorBg: "bg-emerald-300" },
    { label: t("pink", "Pink"), colorBg: "bg-pink-300" },
  ];

  const handleSearch = async () => {
    if (loading) return;
    const loadingId = toast.loading(t("searchingMedicine", "Searching for medicines..."));
    setLoading(true);
    setHasSearched(true);
    try {
      const response = await api.get('/medicines/identify', {
        params: {
          shape: selectedShape,
          color: selectedColor,
          ...(imprint ? { imprint } : {}),
        },
      });

      const found: MedicineIdentificationResult[] = Array.isArray(response.data) ? response.data : [];
      setResults(found);
      if (found.length) {
        toast.update(loadingId, {
          type: "success",
          title: t("toastMedicineMatches", "Medicines found"),
          message: `${found.length} ${t("searchResults", "Search Results").toLowerCase()}`,
        });
      } else {
        toast.update(loadingId, {
          type: "info",
          title: t("toastNoMedicineMatches", "No matching medicines"),
          message: t("noMatchingMedicines", "No matching medicines found for the selected characteristics."),
        });
      }
    } catch (error: unknown) {
      console.error("Error identifying medicine:", error);
      toast.dismiss(loadingId);
      toast.fromError(
        error,
        "fetchError",
        "Failed to fetch medicine identification. Please try again.",
        "toastMedicineSearchFailed",
        "Medicine search failed",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-2 sm:p-4 lg:p-8 max-w-7xl mx-auto space-y-6 sm:space-y-8">
      <div className="mb-6 sm:mb-8">
        <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-slate-900 tracking-tight mb-2">
          {t("knowYourMedicineTitle", "Know Your Medicine")}
        </h1>
        <p className="text-slate-500 text-xs sm:text-sm font-medium">
          {t("knowYourMedicineSubtitle", "Identify medicines by their visual characteristics")}
        </p>
      </div>

      {/* Select Medicine Shape Section */}
      <div className="bg-white rounded-2xl p-4 sm:p-6 lg:p-8 border border-gray-100 shadow-xs space-y-4 sm:space-y-6">
        <h2 className="text-sm sm:text-base font-bold text-gray-900">
          {t("selectMedicineShape", "Select Medicine Shape")}
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
          {shapes.map((item) => (
            <MedicineShapeCard
              key={item.label}
              label={item.label}
              icon={item.icon}
              isSelected={selectedShape === item.label}
              onClick={() => setSelectedShape(item.label)}
            />
          ))}
        </div>
      </div>

      {/* Select Color Section */}
      <div className="bg-white rounded-2xl p-4 sm:p-6 lg:p-8 border border-gray-100 shadow-xs space-y-4 sm:space-y-6">
        <h2 className="text-sm sm:text-base font-bold text-gray-900">
          {t("selectColor", "Select Color")}
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
          {colors.map((item) => (
            <MedicineColorCard
              key={item.label}
              label={item.label}
              colorBg={item.colorBg}
              isSelected={selectedColor === item.label}
              onClick={() => setSelectedColor(item.label)}
            />
          ))}
        </div>
      </div>

      {/* Additional Details Section */}
      <div className="bg-white rounded-2xl p-4 sm:p-6 lg:p-8 border border-gray-100 shadow-xs space-y-3 sm:space-y-4">
        <div>
          <h2 className="text-sm sm:text-base font-bold text-gray-900 mb-1">
            {t("additionalDetails", "Additional Details (Optional)")}
          </h2>
          <p className="text-xs font-semibold text-gray-400 tracking-wider uppercase">
            {t("imprintText", "Imprint/Text on Medicine")}
          </p>
        </div>
        <input
          type="text"
          value={imprint}
          onChange={(e) => setImprint(e.target.value)}
          placeholder={t("imprintPlaceholder", "e.g., IBU 200, A12, etc.")}
          className="w-full bg-white px-4 py-3 sm:py-3.5 rounded-xl border border-gray-200 text-xs sm:text-sm text-gray-900 placeholder:text-gray-400 outline-hidden focus:border-blue-500 transition-all shadow-xs"
        />
      </div>

      {/* Search Button */}
      <button
        onClick={() => void handleSearch()}
        disabled={loading}
        className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 sm:py-3.5 rounded-xl transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 text-xs sm:text-sm"
      >
        {loading && <Loader2 className="h-4 w-4 sm:h-5 sm:w-5 animate-spin" />}
        <span>{loading ? t("searching", "Searching...") : t("identifyMedicine", "Identify Medicine")}</span>
      </button>

      {/* Results Section */}
      {hasSearched && (
        <div className="bg-white rounded-2xl p-4 sm:p-6 lg:p-8 border border-gray-100 shadow-xs space-y-4">
          <h2 className="text-base sm:text-lg font-bold text-gray-900">
            {t("searchResults", "Search Results")}
          </h2>
          {results.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              {results.map((med, index) => (
                <div key={index} className="p-4 border border-gray-100 rounded-xl bg-gray-50/50 space-y-1">
                  <h3 className="font-bold text-gray-900 text-sm sm:text-base">{med.name}</h3>
                  <p className="text-xs sm:text-sm text-gray-600">
                    {t("color", "Color")}: {med.color} | {t("shape", "Shape")}: {med.shape}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs sm:text-sm text-gray-500">
              {t("noMatchingMedicines", "No matching medicines found for the selected characteristics.")}
            </p>
          )}
        </div>
      )}
    </div>
  );
}