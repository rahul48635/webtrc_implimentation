import { useEffect, useRef, useState } from "react";

export const Receiver = () => {
  const socketRef = useRef<WebSocket | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const iceQueueRef = useRef<RTCIceCandidateInit[]>([]);
  const [connected, setConnected] = useState(false);

  // 1️⃣ Create WebSocket ONCE
  useEffect(() => {
    const socket = new WebSocket("ws://localhost:8081");
    socketRef.current = socket;

    socket.onopen = () => {
      console.log("Receiver WS connected");
      socket.send(JSON.stringify({ type: "receiver" }));
      setConnected(true);
    };

    socket.onmessage = async (event) => {
      const message = JSON.parse(event.data);
      const pc = pcRef.current;

      if (!pc) return;

      // 2️⃣ Receive offer
      if (message.type === "createOffer") {
        await pc.setRemoteDescription(message.sdp);

        // 3️⃣ Create + send answer
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);

        socket.send(
          JSON.stringify({
            type: "createAnswer",
            sdp: answer,
          }),
        );

        // 4️⃣ Flush queued ICE
        iceQueueRef.current.forEach((c) => pc.addIceCandidate(c));
        iceQueueRef.current = [];
      }

      // 5️⃣ Receive ICE
      if (message.type === "iceCandidate") {
        if (pc.remoteDescription) {
          await pc.addIceCandidate(message.candidate);
        } else {
          iceQueueRef.current.push(message.candidate);
        }
      }
    };

    socket.onerror = (err) => {
      console.error("Receiver WS error", err);
    };

    return () => {
      socket.close();
    };
  }, []);

  // 2️⃣ Start receiving
  const startReceiving = () => {
    const socket = socketRef.current;
    if (!socket) return alert("Socket not ready");

    const pc = new RTCPeerConnection();
    pcRef.current = pc;

    pc.ontrack = (event) => {
      console.log("Track received");
      if (videoRef.current) {
        videoRef.current.srcObject = event.streams[0];
      }
    };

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
  };

  return (
    <div>
      <h2>Receiver</h2>

      <video
        ref={videoRef}
        autoPlay
        playsInline
        style={{ width: "300px", border: "1px solid black" }}
      />

      <br />

      <button
        onClick={startReceiving}
        disabled={!connected}
        className="cursor-pointer"
      >
        Start Receiving
      </button>
    </div>
  );
};
