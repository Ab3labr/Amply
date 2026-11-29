"use client";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Navbar } from "@/components/ui/Navbar";
import { PageContainer } from "@/components/ui/PageContainer";
import { diag } from "@/lib/sync-diag";
import { motion } from "framer-motion";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function JoinPage() {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [pendingRoom, setPendingRoom] = useState<{code: string, hostName: string} | null>(null);
  const router = useRouter();

  const handleCheckCode = useCallback(async () => {
    if (!name || !code) return;
    setError("");
    setIsLoading(true);
    const roomCode = code.trim().toUpperCase();

    try {
      const res = await fetch(`/api/rooms/${roomCode}`, { cache: "no-store" });
      if (!res.ok) {
        const payload: unknown = await res.json().catch(() => null);
        const serverMessage =
          payload && typeof payload === "object" && "error" in payload &&
          typeof payload.error === "string"
            ? payload.error
            : null;
        setError(
          res.status === 404
            ? "Room not found on this server. Check the code and make sure both devices use the same server. On a LAN, open Amply at the host computer's LAN IP, not localhost on the guest device."
            : serverMessage ?? `Could not check the room (HTTP ${res.status}). Try again.`
        );
        return;
      }
      const data = await res.json();
      if (typeof data.hostName !== "string" || !data.hostName) {
        throw new Error("The room response did not include a host name.");
      }
      setPendingRoom({ code: roomCode, hostName: data.hostName });
    } catch (error) {
      console.error("[join] Room lookup failed.", error);
      setError("Could not reach the room server. Check your connection and try again.");
    } finally {
      setIsLoading(false);
    }
  }, [code, name]);

  const handleConfirmJoin = useCallback(async (confirm: boolean) => {
    if (!confirm) {
      setPendingRoom(null);
      return;
    }

    if (!pendingRoom) return;
    setIsLoading(true);
    const joinStart = performance.now();
    const roomCode = pendingRoom.code;
    diag("GUEST", roomCode, "JOIN", "request", {});
    try {
      const res = await fetch(`/api/rooms/${pendingRoom.code}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      diag("GUEST", roomCode, "JOIN", "response", {
        status: res.status,
        rttMs: +(performance.now() - joinStart).toFixed(2),
      });
      if (res.ok) {
        router.push(`/room/${pendingRoom.code}`);
      } else {
        const payload: unknown = await res.json().catch(() => null);
        const serverMessage =
          payload && typeof payload === "object" && "error" in payload &&
          typeof payload.error === "string"
            ? payload.error
            : null;
        setError(
          res.status === 404
            ? "This room is not available on this server. Ask the host to confirm the code and server. On a LAN, both devices must use the host computer's LAN IP, not localhost on the guest device."
            : serverMessage ?? `Could not join the room (HTTP ${res.status}). Try again.`
        );
        if (res.status === 404) setPendingRoom(null);
      }
    } catch (error) {
      console.error("[join] Joining the room failed.", error);
      setError("Could not reach the room server. Check your connection and try again.");
    } finally {
      setIsLoading(false);
    }
  }, [name, pendingRoom, router]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Enter") {
        e.preventDefault();
        if (pendingRoom) {
          void handleConfirmJoin(true);
        } else if (name && code && !isLoading) {
          void handleCheckCode();
        }
      } else if (e.key === "Escape") {
        e.preventDefault();
        if (pendingRoom) {
          void handleConfirmJoin(false);
        } else {
          router.push("/");
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [code, handleCheckCode, handleConfirmJoin, isLoading, name, pendingRoom, router]);

  return (
    <PageContainer>
      <Navbar />

      <main className="flex-1 w-full max-w-[400px] flex flex-col items-center justify-center mt-12 mb-20 z-10 mx-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.98, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          className="w-full flex flex-col items-center gap-6"
        >
          {pendingRoom ? (
            <>
              <h1 className="text-[28px] font-bold text-primary w-full text-center mb-2 tracking-tight">
                Join {pendingRoom.hostName}&apos;s Room?
              </h1>
              {error && (
                <span role="alert" className="w-full text-center text-[15px] font-medium text-[#ff5a5a]">
                  {error}
                </span>
              )}
              <div className="w-full flex flex-col gap-3 mt-4">
                <Button 
                  className="w-full" 
                  onClick={() => handleConfirmJoin(true)}
                  disabled={isLoading}
                >
                  {isLoading ? "Joining..." : "Yes, Join"}
                </Button>
                <Button 
                  variant="secondary" 
                  className="w-full" 
                  onClick={() => handleConfirmJoin(false)}
                  disabled={isLoading}
                >
                  No, Cancel
                </Button>
              </div>
            </>
          ) : (
            <>
              <h1 className="text-[32px] font-bold text-primary w-full text-center mb-2 tracking-tight">
                Join a Room
              </h1>
              
              <div className="w-full space-y-4">
                <Input 
                  placeholder="Your Name" 
                  value={name}
                  onChange={(e) => {setName(e.target.value); setError("");}}
                  disabled={isLoading}
                />
                <Input 
                  placeholder="Room Code (e.g. A7F9XQ)" 
                  value={code}
                  onChange={(e) => {setCode(e.target.value); setError("");}}
                  className="uppercase"
                  maxLength={6}
                  disabled={isLoading}
                />
              </div>

              {error && (
                <span className="text-[#ff5a5a] text-[15px] font-medium w-full text-center">{error}</span>
              )}

              <div className="w-full flex flex-col gap-3 mt-4">
                <Button 
                  className="w-full" 
                  onClick={handleCheckCode}
                  disabled={!name || !code || isLoading}
                  style={{ opacity: (!name || !code || isLoading) ? 0.5 : 1 }}
                >
                  {isLoading ? "Checking..." : "Continue"}
                </Button>
                <Button variant="secondary" className="w-full" onClick={() => router.push("/")} disabled={isLoading}>
                  Back
                </Button>
              </div>
            </>
          )}
        </motion.div>
      </main>
    </PageContainer>
  );
}
