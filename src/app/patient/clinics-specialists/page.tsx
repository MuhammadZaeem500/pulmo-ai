"use client";

import { useState, useEffect } from "react";
import DoctorClinicCard from "@/components/common/DoctorClinicCard";
import { Search, Building2, User, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import api from "@/services/api";
import { useToast } from "@/hooks/useToast";

interface DirectoryEntity {
  id: string;
  userId?: string;
  name?: string;
  fullName?: string;
  specialty?: string;
  specialization?: string;
  hospital?: string;
  address?: string;
  city?: string;
  location?: string;
  phone?: string;
  consultationHours?: string;
  email?: string;
  type?: string;
  [key: string]: unknown;
}

export default function ClinicsSpecialistsPage() {
  const toast = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<"clinics" | "specialists">(
    "clinics",
  );

  const router = useRouter();

  const [data, setData] = useState<DirectoryEntity[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const endpoint =
          activeTab === "clinics"
            ? "/patient/directory/clinics"
            : "/patient/directory/doctors";

        const response = await api.get(endpoint);
        setData(response.data?.data || response.data || []);
      } catch (error) {
        console.error("Error fetching data:", error);
        toast.fromError(error, "failedLoadDirectory", "Couldn't load the directory.");
      } finally {
        setLoading(false);
      }
    };

    void fetchData();
  }, [activeTab, toast]);

  const filteredData = data.filter((item) => {
    const searchLower = searchQuery.toLowerCase();
    if (activeTab === "clinics") {
      return (
        item.name?.toLowerCase().includes(searchLower) ||
        item.address?.toLowerCase().includes(searchLower) ||
        item.city?.toLowerCase().includes(searchLower)
      );
    } else {
      return (
        item.fullName?.toLowerCase().includes(searchLower) ||
        item.specialization?.toLowerCase().includes(searchLower)
      );
    }
  });

  return (
    <div className="p-2 sm:p-4 lg:p-8 max-w-7xl mx-auto space-y-6 sm:space-y-8">
      <div className="mb-6 sm:mb-8">
        <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-slate-900 tracking-tight mb-2">
          Clinics & Specialists
        </h1>
        <p className="text-slate-500 text-xs sm:text-sm font-medium">
          Find nearby clinics and pulmonary specialists
        </p>
      </div>

      <div className="relative">
        <Search className="absolute start-4 top-1/2 -translate-y-1/2 w-4 h-4 sm:w-5 sm:h-5 text-gray-400" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search by name, location, or specialty..."
          className="w-full bg-white ps-11 sm:ps-12 pe-4 py-2.5 sm:py-3.5 rounded-xl sm:rounded-2xl border border-gray-200 text-xs sm:text-sm text-gray-900 placeholder:text-gray-400 outline-hidden focus:border-blue-500 transition-all shadow-xs"
        />
      </div>

      <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
        <button
          onClick={() => {
            setActiveTab("clinics");
            setSearchQuery("");
          }}
          className={`flex-1 sm:flex-none px-4 sm:px-6 py-2 sm:py-2.5 rounded-xl font-medium text-xs sm:text-sm transition-all cursor-pointer shadow-xs text-center ${
            activeTab === "clinics"
              ? "bg-[#2F80ED] text-white"
              : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-50"
          }`}
        >
          Nearby Clinics
        </button>
        <button
          onClick={() => {
            setActiveTab("specialists");
            setSearchQuery("");
          }}
          className={`flex-1 sm:flex-none px-4 sm:px-6 py-2 sm:py-2.5 rounded-xl font-medium text-xs sm:text-sm transition-all cursor-pointer text-center ${
            activeTab === "specialists"
              ? "bg-[#2F80ED] text-white"
              : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-50"
          }`}
        >
          Specialists
        </button>
      </div>

      <div className="space-y-4 relative min-h-50">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
          </div>
        ) : filteredData.length > 0 ? (
          filteredData.map((item) => (
            <DoctorClinicCard
              key={item.id}
              icon={
                activeTab === "clinics" ? (
                  <Building2 className="w-5 h-5" />
                ) : (
                  <User className="w-5 h-5" />
                )
              }
              title={activeTab === "clinics" ? (item.name || "Clinic") : (item.fullName || "Specialist")}
              subtitle={
                activeTab === "clinics"
                  ? `${item.address || "Address unavailable"} • ${item.city || ""}`
                  : (item.specialization || item.specialty || "Specialist")
              }
              metaText={
                activeTab === "clinics"
                  ? "Verified Clinic"
                  : `License: ${item.licenseNumber || "N/A"}`
              }
              availability={
                activeTab === "specialists"
                  ? "Available for Booking"
                  : undefined
              }
              rating="4.8"
              actionText={
                activeTab === "clinics"
                  ? "View Details & Book"
                  : "Book Appointment"
              }
              onActionClick={() => {
                router.push(`/patient/appointments`);
              }}
            />
          ))
        ) : (
          <div className="text-center py-16 bg-white rounded-2xl border border-gray-100 shadow-xs">
            <p className="text-gray-500 text-sm">
              No matching {activeTab} found.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
