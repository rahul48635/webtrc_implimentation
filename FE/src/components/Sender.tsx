import { useEffect, useRef, useState } from "react";

export const Sender = () => {
  const socketRef = useRef<WebSocket | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const iceQueueRef = useRef<RTCIceCandidate[]>([]);
  const [connected, setConnected] = useState(false);

  // 1️⃣ Create WebSocket ONCE
  useEffect(() => {
    const socket = new WebSocket("ws://localhost:8081");
    socketRef.current = socket;

    socket.onopen = () => {
      socket.send(JSON.stringify({ type: "sender" }));
      setConnected(true);
    };

    socket.onmessage = async (event) => {
      const message = JSON.parse(event.data);
      const pc = pcRef.current;
      if (!pc) return;

      if (message.type === "createAnswer") {
        await pc.setRemoteDescription(message.sdp);

        // flush queued ICE
        iceQueueRef.current.forEach((c) => pc.addIceCandidate(c));
        iceQueueRef.current = [];
      }

      if (message.type === "iceCandidate") {
        if (pc.remoteDescription) {
          await pc.addIceCandidate(message.candidate);
        } else {
          iceQueueRef.current.push(message.candidate);
        }
      }
    };

    return () => {
      console.log("Sender cleanup");
    };
  }, []);

  // 2️⃣ Start WebRTC
  const startStreaming = async () => {
    const socket = socketRef.current;
    if (!socket) {
      alert("Socket not ready");
      return;
    }

    const pc = new RTCPeerConnection();
    pcRef.current = pc;

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        socket.send(
          JSON.stringify({
            type: "iceCandidate",
            candidate: event.candidate,
          }),
        );
      }
    };

    // 3️⃣ Get camera + add tracks
    const stream = await navigator.mediaDevices.getUserMedia({
      video: true,
      audio: true,
    });
    if (videoRef.current) {
      videoRef.current.srcObject = stream;
    }

    stream.getTracks().forEach((track) => pc.addTrack(track, stream));

    // 4️⃣ Create + send offer
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);

    socket.send(
      JSON.stringify({
        type: "createOffer",
        sdp: offer,
      }),
    );
  };

  return (
    <div>
      <h2>Sender</h2>

      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        style={{ width: "300px", border: "1px solid black" }}
      />

      <br />

      <button
        onClick={startStreaming}
        disabled={!connected}
        className="cursor-pointer"
      >
        Start Streaming
      </button>
    </div>
  );
};
