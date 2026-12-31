"use client";

import React, { useState, useEffect } from "react";
import axios from "axios";
import api from "@/services/api";
import { ShieldCheck, UserCheck, XCircle, Stethoscope, Mail, Eye, X, FileText, ExternalLink, Loader2 } from "lucide-react";
import { getErrorMessage } from "@/lib/error";
import { useToast } from "@/hooks/useToast";
import { useLocale } from "@/components/providers/LocaleProvider";

interface PendingDoctorProfile {
  id: string;
  fullName?: string;
  specialization?: string;
  specialty?: string;
  licenseNumber?: string;
  pmdcNumber?: string;
  hospital?: string;
  hospitalAffiliation?: string;
  phone?: string;
  phoneNumber?: string;
  qualifications?: string[];
  experience?: number;
  yearsOfExperience?: string | number;
  verificationStatus?: string;
  consultationHours?: string;
  createdAt?: string;
  cnicFrontUrl?: string | null;
  cnicBackUrl?: string | null;
  practiceLicenseUrl?: string | null;
  pmdcCertificateUrl?: string | null;
  user?: {
    email?: string;
  };
}

const VERIFICATION_DOC_KEYS = [
  "cnicFrontUrl",
  "cnicBackUrl",
  "practiceLicenseUrl",
  "pmdcCertificateUrl",
] as const;

type VerificationDocKey = (typeof VERIFICATION_DOC_KEYS)[number];

type LoadedDoc = { url: string; type: string } | "missing" | "failed";

export default function DoctorVerificationPage() {
  const { t } = useLocale();
  const toast = useToast();
  const [pendingDoctors, setPendingDoctors] = useState<PendingDoctorProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [selectedDoctor, setSelectedDoctor] = useState<PendingDoctorProfile | null>(null);
  const [loadedDocs, setLoadedDocs] = useState<Record<string, LoadedDoc>>({});
  const [previewDoc, setPreviewDoc] = useState<{ url: string; type: string; label: string } | null>(null);

  useEffect(() => {
    const fetchDoctors = async () => {
      try {
        setLoading(true);
        const response = await api.get("/admin/doctors");
        
        const data = (response.data || response) as PendingDoctorProfile[];

        const pending = data.filter(
          (doc) => doc.verificationStatus === "PENDING"
        );
        setPendingDoctors(pending);
      } catch (err: unknown) {
        setError(getErrorMessage(err, "Failed to load pending doctor requests."));
      } finally {
        setLoading(false);
      }
    };

    void fetchDoctors();
  }, []);

  // Identity documents need the admin's token, which <img> and <iframe> cannot
  // send, so each file is downloaded here and shown from memory. A 404 means an
  // older upload that was lost when the server was redeployed.
  useEffect(() => {
    if (!selectedDoctor) return;
    let cancelled = false;
    const objectUrls: string[] = [];

    for (const key of VERIFICATION_DOC_KEYS) {
      const docUrl = selectedDoctor[key];
      if (!docUrl || docUrl.startsWith("data:")) continue;
      api
        .get<Blob>(docUrl, { responseType: "blob" })
        .then(({ data }) => {
          if (cancelled) return;
          const url = URL.createObjectURL(data);
          objectUrls.push(url);
          setLoadedDocs((prev) => ({ ...prev, [docUrl]: { url, type: data.type } }));
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          if (axios.isAxiosError(err) && err.response?.status === 404) {
            setLoadedDocs((prev) => ({ ...prev, [docUrl]: "missing" }));
          } else {
            setLoadedDocs((prev) => ({ ...prev, [docUrl]: "failed" }));
            toast.fromError(err, "documentCheckFailed", "Could not reach the server to load the documents.");
          }
        });
    }

    return () => {
      cancelled = true;
      objectUrls.forEach((url) => URL.revokeObjectURL(url));
      setLoadedDocs({});
      setPreviewDoc(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once per opened doctor
  }, [selectedDoctor]);

  const handleStatusUpdate = async (doctorId: string, status: "APPROVED" | "REJECTED") => {
    if (actionLoading) return;
    try {
      setActionLoading(doctorId);

      await api.patch(`/admin/doctors/${doctorId}/verify`, { status });
      
      setPendingDoctors((prev) => prev.filter((doc) => doc.id !== doctorId));
      setSelectedDoctor(null);
      if (status === "APPROVED") {
        toast.success(t("toastDoctorApproved", "Doctor approved"));
      } else {
        toast.info(t("toastDoctorRejected", "Doctor application rejected"));
      }
    } catch (err: unknown) {
      toast.fromError(err, "failedUpdateDoctorStatus", "Failed to update the doctor's status. Please try again.");
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-sm text-slate-500 flex items-center gap-2">
          <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
          Loading verification requests...
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-wider text-blue-600/80 uppercase mb-1">
            — Credential Operations
          </p>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900">
            Doctor Verification Requests
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-0.5 max-w-2xl">
            Review professional credentials and approve or reject pending doctor accounts.
            Doctors will only be able to sign in once their account is verified and activated by an administrator.
          </p>
        </div>
        <div className="shrink-0 self-start sm:self-center px-4 py-2 rounded-full bg-blue-50 border border-blue-100 text-blue-700 text-xs sm:text-sm font-medium flex items-center gap-2 shadow-sm">
          <ShieldCheck className="w-4 h-4 text-blue-500" />
          {pendingDoctors.length} Pending Review
        </div>
      </div>

      {error && (
        <div className="mb-8 p-4 bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl font-medium shadow-inner">
          {error}
        </div>
      )}

      {pendingDoctors.length === 0 && !error ? (
        <div className="text-center py-20 bg-white rounded-3xl border border-slate-100 shadow-lg flex flex-col items-center justify-center">
          <Stethoscope className="w-16 h-16 text-slate-300 mb-6" />
          <h3 className="text-xl font-bold text-slate-800">No pending requests</h3>
          <p className="text-slate-500 mt-2 max-w-md">
            Great job! All submitted doctor accounts have been reviewed and processed.
            New registrations will appear here for verification.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {pendingDoctors.map((doc) => (
            <div
              key={doc.id}
              className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm hover:border-blue-100 hover:shadow-md transition-all duration-200 flex flex-col md:flex-row md:items-center md:justify-between gap-6"
            >
              <div className="flex items-start gap-4">
                <div className="shrink-0 p-3 rounded-xl bg-slate-100 border border-slate-200 text-slate-500">
                  <Stethoscope className="w-6 h-6" />
                </div>
                <div className="space-y-1.5">
                  <div>
                    <h3 className="text-base font-bold text-slate-950">
                      Dr. {doc.fullName || "N/A"}
                    </h3>
                    <div className="flex items-center gap-1.5 text-slate-500 text-sm mt-0.5">
                      <Mail className="w-3.5 h-3.5" />
                      <span>{doc.user?.email || "N/A"}</span>
                    </div>
                  </div>
                  {/* Document attachment badge */}
                  {(doc.cnicFrontUrl || doc.cnicBackUrl || doc.practiceLicenseUrl || doc.pmdcCertificateUrl) && (
                    <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 border border-blue-100 text-blue-600 text-[10px] font-bold">
                      <FileText className="w-3 h-3" />
                      {[doc.cnicFrontUrl, doc.cnicBackUrl, doc.practiceLicenseUrl, doc.pmdcCertificateUrl].filter(Boolean).length} Documents Attached
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-6 w-full md:w-auto">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-8 text-sm text-slate-700">
                  <div className="bg-slate-50 px-4 py-2.5 rounded-lg border border-slate-100 sm:bg-transparent sm:border-none sm:px-0 sm:py-0">
                    <span className="text-slate-500 text-xs block sm:hidden">Specialization</span>
                    {doc.specialization || "N/A"}
                  </div>
                  <div className="bg-slate-50 px-4 py-2.5 rounded-lg border border-slate-100 sm:bg-transparent sm:border-none sm:px-0 sm:py-0">
                    <span className="text-slate-500 text-xs block sm:hidden">License / PMDC Number</span>
                    {doc.licenseNumber || "N/A"}
                  </div>
                  <div className="bg-slate-50 px-4 py-2.5 rounded-lg border border-slate-100 sm:bg-transparent sm:border-none sm:px-0 sm:py-0">
                    <span className="text-slate-500 text-xs block sm:hidden">Submitted Date</span>
                    {doc.createdAt
                      ? new Date(doc.createdAt).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })
                      : "—"}
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-3 sm:pt-0 w-full sm:w-auto justify-end border-t border-slate-100 sm:border-none">
                  <button
                    onClick={() => setSelectedDoctor(doc)}
                    className="py-2 px-3 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Eye className="w-4 h-4 text-blue-600" /> Details
                  </button>
                  <button
                    onClick={() => void handleStatusUpdate(doc.id, "REJECTED")}
                    disabled={actionLoading === doc.id}
                    className="py-2.5 px-4 rounded-xl border border-red-200 text-red-700 font-semibold text-sm hover:bg-red-50 transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:pointer-events-none"
                  >
                    <XCircle className="w-4 h-4" />
                    {actionLoading === doc.id ? "..." : "Reject"}
                  </button>
                  <button
                    onClick={() => void handleStatusUpdate(doc.id, "APPROVED")}
                    disabled={actionLoading === doc.id}
                    className="py-2.5 px-4 rounded-xl bg-linear-to-r from-blue-600 to-blue-700 text-white font-semibold text-sm hover:from-blue-700 hover:to-blue-800 transition-all flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-50 disabled:pointer-events-none"
                  >
                    <UserCheck className="w-4 h-4" />
                    {actionLoading === doc.id ? "Updating..." : "Verify"}
                  </button>
                </div>
              </div>
            </div>
          ))}
          <p className="text-xs text-slate-400 text-end pt-4">
            Requests are ordered by submission date, newest first.
          </p>
        </div>
      )}

      {/* DETAIL MODAL FOR SUBMITTED RECORDS */}
      {selectedDoctor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 backdrop-blur-xs p-3 sm:p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full max-h-[calc(100dvh-1.5rem)] overflow-y-auto p-4 sm:p-6 space-y-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">Doctor Credentials Review</h2>
                <p className="text-xs text-slate-400">Complete record of submitted registration data</p>
              </div>
              <button 
                onClick={() => setSelectedDoctor(null)}
                className="p-2 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs max-h-[60vh] overflow-y-auto pe-1">
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-slate-50 p-3 rounded-2xl space-y-1">
                  <span className="text-slate-400 font-semibold block">Full Name</span>
                  <span className="font-bold text-slate-800 text-sm">{selectedDoctor.fullName}</span>
                </div>
                <div className="bg-slate-50 p-3 rounded-2xl space-y-1">
                  <span className="text-slate-400 font-semibold block">Email Address</span>
                  <span className="font-bold text-slate-800">{selectedDoctor.user?.email || 'N/A'}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="bg-slate-50 p-3 rounded-2xl space-y-1">
                  <span className="text-slate-400 font-semibold block">Specialization</span>
                  <span className="font-bold text-slate-800">{selectedDoctor.specialization}</span>
                </div>
                <div className="bg-slate-50 p-3 rounded-2xl space-y-1">
                  <span className="text-slate-400 font-semibold block">License Number</span>
                  <span className="font-bold text-slate-800">{selectedDoctor.licenseNumber}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="bg-slate-50 p-3 rounded-2xl space-y-1">
                  <span className="text-slate-400 font-semibold block">Phone Number</span>
                  <span className="font-bold text-slate-800">{selectedDoctor.phone || 'Not provided'}</span>
                </div>
                <div className="bg-slate-50 p-3 rounded-2xl space-y-1">
                  <span className="text-slate-400 font-semibold block">Experience</span>
                  <span className="font-bold text-slate-800">{selectedDoctor.yearsOfExperience ? `${selectedDoctor.yearsOfExperience} Years` : 'Not specified'}</span>
                </div>
              </div>

              <div className="bg-slate-50 p-3 rounded-2xl space-y-1">
                <span className="text-slate-400 font-semibold block">Hospital / Clinic Affiliation</span>
                <span className="font-bold text-slate-800">{selectedDoctor.hospitalAffiliation || 'Independent Practice'}</span>
              </div>

              <div className="bg-slate-50 p-3 rounded-2xl space-y-1">
                <span className="text-slate-400 font-semibold block">Qualifications</span>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {selectedDoctor.qualifications && selectedDoctor.qualifications.length > 0 ? (
                    selectedDoctor.qualifications.map((q: string, i: number) => (
                      <span key={i} className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded-md font-bold text-[10px]">
                        {q}
                      </span>
                    ))
                  ) : (
                    <span className="text-slate-500">None listed</span>
                  )}
                </div>
              </div>

              {/* Submitted Verification Documents */}
              <div className="bg-linear-to-br from-blue-50 to-slate-50 p-4 rounded-2xl space-y-3 border border-blue-100">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-blue-600" />
                  <span className="text-blue-700 font-bold text-xs uppercase tracking-wider">Submitted Verification Documents</span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {([
                    { key: 'cnicFrontUrl', label: 'CNIC Front' },
                    { key: 'cnicBackUrl', label: 'CNIC Back' },
                    { key: 'practiceLicenseUrl', label: 'Practice License' },
                    { key: 'pmdcCertificateUrl', label: 'PMDC Certificate' },
                  ] as ReadonlyArray<{ key: VerificationDocKey; label: string }>).map(({ key, label }) => {
                    const docUrl = selectedDoctor[key];
                    const doc: LoadedDoc | undefined = docUrl?.startsWith("data:")
                      ? { url: docUrl, type: docUrl.slice(5, docUrl.search(/[;,]/)) }
                      : loadedDocs[docUrl ?? ""];

                    return (
                      <div key={key} className={`p-3 rounded-xl border ${docUrl ? 'bg-white border-blue-200' : 'bg-slate-100 border-slate-200'}`}>
                        <span className="text-slate-500 font-semibold text-[10px] block mb-1.5">{label}</span>
                        {doc === "missing" ? (
                          <div className="flex items-start gap-1.5 text-amber-700">
                            <XCircle className="w-3.5 h-3.5 shrink-0" />
                            <span className="text-[10px] font-medium">
                              {t("documentFileMissing", "File no longer on the server. Ask the doctor to send it again.")}
                            </span>
                          </div>
                        ) : doc === "failed" ? (
                          <span className="text-[10px] font-medium text-amber-700">
                            {t("documentCheckFailed", "Could not reach the server to load the documents.")}
                          </span>
                        ) : docUrl && !doc ? (
                          <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                        ) : doc ? (
                          <div className="space-y-2">
                            {/* Thumbnail preview for image documents */}
                            {doc.type.startsWith("image/") && (
                              <button
                                type="button"
                                onClick={() => setPreviewDoc({ ...doc, label })}
                                className="block w-full"
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element -- User-uploaded preview (data/remote URL) is not suitable for next/image optimisation */}
                                <img
                                  src={doc.url}
                                  alt={label}
                                  className="w-full h-16 object-cover rounded-lg border border-slate-200 hover:opacity-80 transition-opacity"
                                />
                              </button>
                            )}
                            <div className="flex items-center gap-1.5">
                              <button
                                onClick={() => setPreviewDoc({ ...doc, label })}
                                className="flex-1 py-1.5 px-2 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 font-bold text-[10px] flex items-center justify-center gap-1 cursor-pointer transition-colors"
                              >
                                <Eye className="w-3 h-3" /> View
                              </button>
                              <a
                                href={doc.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="py-1.5 px-2 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 font-bold text-[10px] flex items-center justify-center gap-1 transition-colors"
                              >
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 text-slate-400">
                            <XCircle className="w-3.5 h-3.5" />
                            <span className="text-[10px] font-medium">Not submitted</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="bg-slate-50 p-3 rounded-2xl space-y-2">
                <span className="text-slate-400 font-semibold block">Consultation Hours</span>
                <div className="space-y-1">
                  {selectedDoctor.consultationHours ? (
                    selectedDoctor.consultationHours.split(';').map((slot: string, i: number) => {
                      const trimmed = slot.trim();
                      if (!trimmed) return null;
                      const [day, time] = trimmed.split(': ');
                      const isClosed = time?.toLowerCase() === 'closed';
                      return (
                        <div key={i} className="flex items-center justify-between text-xs py-1 border-b border-slate-200/50 last:border-none">
                          <span className="font-bold text-slate-700">{day}</span>
                          <span className={`font-medium ${isClosed ? 'text-rose-500' : 'text-slate-600'}`}>
                            {time || 'Closed'}
                          </span>
                        </div>
                      );
                    })
                  ) : (
                    <span className="text-slate-500">Standard hours</span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
              <button
                onClick={() => void handleStatusUpdate(selectedDoctor.id, "REJECTED")}
                className="px-4 py-2.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 font-bold text-xs cursor-pointer"
              >
                Reject Account
              </button>
              <button
                onClick={() => void handleStatusUpdate(selectedDoctor.id, "APPROVED")}
                className="px-5 py-2.5 rounded-xl bg-blue-600 text-white hover:bg-blue-700 font-bold text-xs shadow-md cursor-pointer"
              >
                Verify & Approve Account
              </button>
            </div>
          </div>
        </div>
      )}
      {/* DOCUMENT PREVIEW MODAL */}
      {previewDoc && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[90vh] p-6 space-y-4 shadow-2xl border border-slate-100">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">{previewDoc.label}</h3>
              <button
                onClick={() => setPreviewDoc(null)}
                className="p-2 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-50 flex items-center justify-center min-h-75 max-h-[70vh]">
              {previewDoc.type === "application/pdf" ? (
                <iframe
                  src={previewDoc.url}
                  className="w-full h-[70vh] rounded-xl"
                  title={previewDoc.label}
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element -- User-uploaded document preview (data/remote URL) is not suitable for next/image optimisation
                <img
                  src={previewDoc.url}
                  alt={previewDoc.label}
                  className="max-w-full max-h-[70vh] object-contain"
                />
              )}
            </div>
            <div className="flex justify-end">
              <a
                href={previewDoc.url}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 rounded-xl bg-blue-600 text-white hover:bg-blue-700 font-bold text-xs flex items-center gap-1.5 shadow-sm"
              >
                <ExternalLink className="w-3.5 h-3.5" /> Open in New Tab
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}