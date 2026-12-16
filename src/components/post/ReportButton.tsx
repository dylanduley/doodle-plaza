"use client";

import { type SubmitEvent, useId, useRef, useState } from "react";
import { FlagIcon } from "@/components/ui/icons";
import { REPORT_REASONS, ReportError, type ReportTarget, sendReport } from "@/lib/reports";

type Status = { state: "idle" } | { state: "sending" } | { state: "sent" } | { state: "error"; message: string };

/** "Report" pill that asks why, then sends it to the reports table for review. */
export function ReportButton({ target, what, small = false }: { target: ReportTarget; what: string; small?: boolean }) {
  const ref = useRef<HTMLDialogElement | null>(null);
  const id = useId();
  const [reason, setReason] = useState<string>(REPORT_REASONS[0]);
  const [status, setStatus] = useState<Status>({ state: "idle" });

  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus({ state: "sending" });
    try {
      await sendReport(target, reason);
      setStatus({ state: "sent" });
    } catch (err) {
      setStatus({
        state: "error",
        message: err instanceof ReportError ? err.message : "Something went wrong. Please try again.",
      });
    }
  }

  const close = () => ref.current?.close();

  return (
    <>
      <button
        type="button"
        className={small ? "pill-link text-xs" : "pill-link"}
        onClick={() => ref.current?.showModal()}
        disabled={status.state === "sent"}
      >
        <FlagIcon size={small ? 15 : 17} /> {status.state === "sent" ? "Reported" : "Report"}
      </button>

      <dialog
        ref={ref}
        aria-labelledby={`${id}-title`}
        className="confirm-dialog"
        // click on the backdrop closes it
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
      >
        {status.state === "sent" ? (
          <div className="flex flex-col gap-3 p-5">
            <h2 id={`${id}-title`} className="text-lg font-extrabold">
              Thanks for letting us know
            </h2>
            <p className="text-muted">We&apos;ll take a look and remove it if it breaks the rules.</p>
            <button type="button" className="btn mt-1 self-end" onClick={close} autoFocus>
              Close
            </button>
          </div>
        ) : (
          <form className="flex flex-col gap-3 p-5" onSubmit={submit}>
            <h2 id={`${id}-title`} className="text-lg font-extrabold">
              Report this {what}?
            </h2>
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1 text-sm text-muted">What&apos;s wrong with it?</legend>
              {REPORT_REASONS.map((r) => (
                <label key={r} className="flex items-center gap-2 font-semibold">
                  <input
                    type="radio"
                    name={`${id}-reason`}
                    value={r}
                    checked={reason === r}
                    onChange={() => setReason(r)}
                    className="size-4 accent-leaf"
                  />
                  {r}
                </label>
              ))}
            </fieldset>
            {status.state === "error" && (
              <p role="alert" className="field-error">
                {status.message}
              </p>
            )}
            <div className="mt-1 flex flex-wrap justify-end gap-2">
              <button type="button" className="btn" onClick={close} autoFocus>
                Cancel
              </button>
              <button type="submit" className="btn btn-danger" disabled={status.state === "sending"}>
                {status.state === "sending" ? "Sending…" : "Send report"}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}
