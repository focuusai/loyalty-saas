
"use client";

import { useEffect, useState } from "react";

type Program = {
  id: string;
  name: string;
  stamps_required: number;
  reward_name: string;
  active: boolean;
};

type Props = {
  businessName: string;
  businessLocation: string | null;
  programs: Program[];
  onBack: () => void;
  onManage: () => void;
};

export default function InteractiveRewardsPreview({
  businessName,
  businessLocation,
  programs,
  onBack,
  onManage,
}: Props) {
  const activePrograms = programs.filter((program) => program.active);

  const [customerName, setCustomerName] = useState("Alex Morgan");
  const [selectedProgramId, setSelectedProgramId] = useState(
    activePrograms[0]?.id ?? ""
  );
  const [stampProgress, setStampProgress] = useState(0);

  const selectedProgram = activePrograms.find(
    (program) => program.id === selectedProgramId
  ) ?? activePrograms[0];

  useEffect(() => {
    if (!activePrograms.some((program) => program.id === selectedProgramId)) {
      setSelectedProgramId(activePrograms[0]?.id ?? "");
      setStampProgress(0);
    }
  }, [activePrograms, selectedProgramId]);

  useEffect(() => {
    if (selectedProgram) {
      setStampProgress((current) =>
        Math.min(current, selectedProgram.stamps_required)
      );
    }
  }, [selectedProgram]);

  const rewardReady = selectedProgram
    ? stampProgress >= selectedProgram.stamps_required
    : false;

  return (
    <div className="mx-auto max-w-3xl space-y-6">

      <div className="text-center">
        <p className="text-xs font-semibold uppercase tracking-widest text-gray-400">
          INTERACTIVE CUSTOMER PREVIEW
        </p>
        <h3 className="mt-2 text-2xl font-bold">
          Your loyalty experience
        </h3>
        <p className="mt-2 text-sm text-gray-500">
          Change the details below to see how a customer experiences your rewards.
        </p>
        <p className="mt-1 text-xs text-gray-400">
          Simulation only · No real customer data is changed
        </p>
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm space-y-5">
        <div>
          <label className="mb-2 block text-sm font-medium">
            Sample customer name
          </label>
          <input
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="Enter a sample name"
            className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 outline-none focus:border-gray-500"
          />
        </div>

        {activePrograms.length > 0 && (
          <div>
            <label className="mb-2 block text-sm font-medium">
              Loyalty program
            </label>
            <select
              value={selectedProgram?.id ?? ""}
              onChange={(e) => {
                setSelectedProgramId(e.target.value);
                setStampProgress(0);
              }}
              className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 outline-none focus:border-gray-500"
            >
              {activePrograms.map((program) => (
                <option key={program.id} value={program.id}>
                  {program.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {selectedProgram && (
          <div>
            <div className="mb-3 flex items-center justify-between gap-3">
              <label className="text-sm font-medium">
                Simulate stamp progress
              </label>
              <span className="rounded-full bg-gray-100 px-3 py-1 text-sm font-semibold tabular-nums">
                {stampProgress} / {selectedProgram.stamps_required}
              </span>
            </div>

            <input
              type="range"
              min="0"
              max={selectedProgram.stamps_required}
              step="1"
              value={stampProgress}
              onChange={(e) => setStampProgress(Number(e.target.value))}
              className="w-full cursor-pointer accent-gray-900"
            />

            <div className="mt-2 flex justify-between text-xs text-gray-400">
              <span>0 stamps</span>
              <span>{selectedProgram.stamps_required} stamps</span>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setStampProgress(0)}
                className="rounded-xl border border-gray-200 px-3 py-2 text-xs font-medium hover:bg-gray-50"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() =>
                  setStampProgress(
                    Math.floor(selectedProgram.stamps_required / 2)
                  )
                }
                className="rounded-xl border border-gray-200 px-3 py-2 text-xs font-medium hover:bg-gray-50"
              >
                Halfway
              </button>
              <button
                type="button"
                onClick={() =>
                  setStampProgress(selectedProgram.stamps_required)
                }
                className="rounded-xl border border-gray-200 px-3 py-2 text-xs font-medium hover:bg-gray-50"
              >
                Complete reward
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-sm">

        <div className="bg-gray-900 px-6 py-8 text-center text-white">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-2xl">
            ◇
          </div>

          <h3 className="mt-4 text-2xl font-bold">
            {businessName}
          </h3>

          <p className="mt-2 text-sm text-gray-300">
            Your loyalty rewards
          </p>

          {businessLocation && (
            <p className="mt-1 text-xs text-gray-400">
              {businessLocation}
            </p>
          )}
        </div>

        <div className="space-y-5 p-5 sm:p-7">

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
              CUSTOMER LOYALTY CARD
            </p>
            <h4 className="mt-2 text-xl font-bold">
              {customerName.trim() || "Customer Name"}
            </h4>
          </div>

          {!selectedProgram ? (
            <div className="rounded-2xl bg-gray-50 p-8 text-center">
              <p className="font-semibold text-gray-700">
                No active rewards yet
              </p>
              <p className="mt-2 text-sm text-gray-500">
                Activate or create a loyalty program to preview it here.
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-gray-200">

              <div className="bg-gray-50 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                      {businessName}
                    </p>
                    <h4 className="mt-2 text-lg font-bold">
                      {selectedProgram.name}
                    </h4>
                    <p className="mt-1 text-sm text-gray-500">
                      {selectedProgram.reward_name}
                    </p>
                  </div>

                  <div className="rounded-xl bg-white px-3 py-2 text-center shadow-sm">
                    <p className="text-xl font-bold">
                      {selectedProgram.stamps_required}
                    </p>
                    <p className="text-[10px] uppercase tracking-wide text-gray-400">
                      Stamps
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-5">
                <div className="mb-4 flex items-center justify-between">
                  <p className="text-sm font-medium text-gray-600">
                    Your stamp progress
                  </p>
                  <p className="text-sm font-semibold tabular-nums">
                    {Math.round(
                      (stampProgress / selectedProgram.stamps_required) * 100
                    )}%
                  </p>
                </div>

                <div className="grid grid-cols-5 gap-3 sm:grid-cols-10">
                  {Array.from(
                    { length: selectedProgram.stamps_required },
                    (_, index) => {
                      const collected = index < stampProgress;

                      return (
                        <div
                          key={index}
                          className={`flex aspect-square items-center justify-center rounded-full border-2 text-sm transition ${
                            collected
                              ? "border-gray-900 bg-gray-900 text-white"
                              : "border-dashed border-gray-300 bg-gray-50 text-gray-400"
                          }`}
                        >
                          {collected ? "✓" : "◇"}
                        </div>
                      );
                    }
                  )}
                </div>

                <div className="mt-5 border-t border-gray-100 pt-4">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm text-gray-500">
                      {stampProgress} of {selectedProgram.stamps_required} stamps
                    </p>
                    <p className="text-sm font-semibold text-gray-900">
                      {selectedProgram.reward_name}
                    </p>
                  </div>

                  {rewardReady ? (
                    <div className="mt-5 rounded-xl border border-green-200 bg-green-50 p-4 text-center">
                      <p className="font-semibold text-green-800">
                        Reward unlocked!
                      </p>
                      <p className="mt-1 text-sm text-green-700">
                        Your {selectedProgram.reward_name} is ready to redeem.
                      </p>
                    </div>
                  ) : (
                    <div className="mt-5 rounded-xl bg-gray-50 p-4 text-center">
                      <p className="text-sm font-medium text-gray-700">
                        Keep collecting stamps!
                      </p>
                      <p className="mt-1 text-xs text-gray-500">
                        {selectedProgram.stamps_required - stampProgress} more stamps until your reward.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

        </div>
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-5">
        <h4 className="font-semibold">About this preview</h4>
        <p className="mt-2 text-sm leading-6 text-gray-500">
          This is a simulated customer experience. The name and stamp progress
          are temporary preview values. They are not saved and do not affect
          real customer accounts, balances, or transactions.
        </p>
      </div>

      <div className="flex flex-wrap justify-center gap-3">
        <button
          onClick={onBack}
          className="rounded-xl border border-gray-200 px-4 py-3 text-sm font-medium hover:bg-gray-50"
        >
          ← Back to dashboard
        </button>
        <button
          onClick={onManage}
          className="rounded-xl bg-gray-900 px-4 py-3 text-sm font-medium text-white transition hover:bg-gray-700"
        >
          Manage programs
        </button>
      </div>
    </div>
  );
}
