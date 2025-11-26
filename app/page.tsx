"use client";

import { useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";

// Dynamically import html2canvas to avoid SSR issues
const html2canvas = dynamic(() => import("html2canvas"), { ssr: false });

// Dynamically import mermaid to avoid SSR issues
const mermaid = dynamic(() => import("mermaid"), { ssr: false });

interface Example {
  flowchart: string;
  sequence: string;
  gantt: string;
  class: string;
}

const examples: Example = {
  flowchart: `graph TD
    A[Start] --> B{Is it?}
    B -->|Yes| C[OK]
    C --> D[Rethink]
    D --> B
    B ---->|No| E[End]`,

  sequence: `sequenceDiagram
    participant Alice
    participant Bob
    Alice->>Bob: Hello Bob, how are you?
    Bob-->>Alice: Great!
    Bob->>Alice: How about you?
    Alice-->>Bob: Jolly good!`,

  gantt: `gantt
    title A Gantt Diagram
    dateFormat  YYYY-MM-DD
    section Section
    A task           :a1, 2014-01-01, 30d
    Another task     :after a1  , 20d
    section Another
    Task in sec      :2014-01-12  , 12d
    another task      : 24d`,

  class: `classDiagram
    class Animal {
        +String name
        +int age
        +eat()
        +sleep()
    }
    class Dog {
        +String breed
        +bark()
    }
    class Cat {
        +String color
        +meow()
    }
    Animal <|-- Dog
    Animal <|-- Cat`,
};

export default function Home() {
  const [mermaidCode, setMermaidCode] = useState(examples.flowchart);
  const [format, setFormat] = useState<"png" | "jpeg">("png");
  const [isRendering, setIsRendering] = useState(false);
  const [diagramStatus, setDiagramStatus] = useState("Ready to render");
  const [statusClass, setStatusClass] = useState("");
  const [currentDiagramId, setCurrentDiagramId] = useState<string | null>(null);
  const [downloadDisabled, setDownloadDisabled] = useState(true);

  const diagramContainerRef = useRef<HTMLDivElement>(null);
  const renderTimeoutRef = useRef<NodeJS.Timeout>();

  // Initialize Mermaid
  useEffect(() => {
    const initMermaid = async () => {
      if (typeof window !== "undefined") {
        const mermaidModule = await import("mermaid");
        mermaidModule.default.initialize({
          startOnLoad: false,
          theme: "default",
          securityLevel: "loose",
          fontFamily: "Arial, sans-serif",
          flowchart: {
            useMaxWidth: false,
            htmlLabels: true,
          },
          sequence: {
            useMaxWidth: false,
          },
          gantt: {
            useMaxWidth: false,
          },
        });
      }
    };
    initMermaid();
  }, []);

  // Auto-render on code change (with debounce)
  useEffect(() => {
    if (renderTimeoutRef.current) {
      clearTimeout(renderTimeoutRef.current);
    }

    if (mermaidCode.trim()) {
      renderTimeoutRef.current = setTimeout(() => {
        renderDiagram();
      }, 1000);
    }

    return () => {
      if (renderTimeoutRef.current) {
        clearTimeout(renderTimeoutRef.current);
      }
    };
  }, [mermaidCode]);

  const renderDiagram = async () => {
    const code = mermaidCode.trim();

    if (!code) {
      showPlaceholder();
      return;
    }

    if (isRendering) return;

    setIsRendering(true);
    setDiagramStatus("Rendering...");
    setStatusClass("loading");

    try {
      // Clear previous diagram
      if (currentDiagramId && diagramContainerRef.current) {
        const prevElement = document.getElementById(currentDiagramId);
        if (prevElement) {
          prevElement.remove();
        }
      }

      // Generate unique ID for this diagram
      const newDiagramId = "mermaid-" + Date.now();
      setCurrentDiagramId(newDiagramId);

      // Create container for the diagram
      const diagramDiv = document.createElement("div");
      diagramDiv.id = newDiagramId;
      diagramDiv.className = "mermaid";
      diagramDiv.textContent = code;

      // Clear container and add new diagram
      if (diagramContainerRef.current) {
        diagramContainerRef.current.innerHTML = "";
        diagramContainerRef.current.appendChild(diagramDiv);
      }

      // Render the diagram
      const mermaidModule = await import("mermaid");
      await mermaidModule.default.init(undefined, diagramDiv);

      // Update UI
      setDownloadDisabled(false);
      setDiagramStatus("Diagram rendered successfully");
      setStatusClass("success");
    } catch (error) {
      console.error("Mermaid rendering error:", error);
      setDiagramStatus("Failed to render diagram: " + (error as Error).message);
      setStatusClass("error");
      setDownloadDisabled(true);
    } finally {
      setIsRendering(false);
    }
  };

  const downloadDiagram = async () => {
    if (!currentDiagramId) return;

    const diagramElement = document.getElementById(currentDiagramId);
    if (!diagramElement) return;

    const filename = `mermaid-diagram-${Date.now()}.${format}`;

    try {
      setDiagramStatus("Preparing download...");
      setStatusClass("loading");

      // Use html2canvas to capture the diagram
      const html2canvasModule = await import("html2canvas");
      const canvas = await html2canvasModule.default(diagramElement, {
        backgroundColor: "#ffffff",
        scale: 3, // Even higher quality for better downloads
        useCORS: true,
        allowTaint: true,
        width: diagramElement.scrollWidth,
        height: diagramElement.scrollHeight,
        scrollX: 0,
        scrollY: 0,
      });

      // Convert to desired format
      const dataURL = canvas.toDataURL(`image/${format}`, 0.9);

      // Create download link
      const link = document.createElement("a");
      link.download = filename;
      link.href = dataURL;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setDiagramStatus(`Downloaded as ${filename}`);
      setStatusClass("success");
    } catch (error) {
      console.error("Download error:", error);
      setDiagramStatus(
        "Failed to download diagram: " + (error as Error).message
      );
      setStatusClass("error");
    }
  };

  const clearDiagram = () => {
    setMermaidCode("");
    showPlaceholder();
    setDownloadDisabled(true);
    setCurrentDiagramId(null);
    setDiagramStatus("Ready to render");
    setStatusClass("");
  };

  const showPlaceholder = () => {
    if (diagramContainerRef.current) {
      diagramContainerRef.current.innerHTML = `
        <div class="placeholder">
          <div class="placeholder-icon">📊</div>
          <p>Enter Mermaid code to see your diagram</p>
        </div>
      `;
    }
  };

  const loadExample = (exampleType: keyof Example) => {
    setMermaidCode(examples[exampleType]);
  };

  return (
    <div className="container">
      {/* Left Panel - Code Entry */}
      <div className="left-panel">
        <div className="panel-header">
          <h2>Mermaid Code</h2>
          <div className="format-selector">
            <label htmlFor="format">Download Format:</label>
            <select
              id="format"
              value={format}
              onChange={(e) => setFormat(e.target.value as "png" | "jpeg")}
            >
              <option value="png">PNG</option>
              <option value="jpeg">JPEG</option>
            </select>
          </div>
        </div>
        <textarea
          id="mermaid-code"
          value={mermaidCode}
          onChange={(e) => setMermaidCode(e.target.value)}
          placeholder="Enter your Mermaid diagram code here..."
        />
        <div className="button-group">
          <button
            className="btn btn-primary"
            onClick={renderDiagram}
            disabled={isRendering}
          >
            Render Diagram
          </button>
          <button
            className="btn btn-success"
            onClick={downloadDiagram}
            disabled={downloadDisabled}
          >
            Download
          </button>
          <button className="btn btn-secondary" onClick={clearDiagram}>
            Clear
          </button>
        </div>
        <div className="examples">
          <h3>Examples</h3>
          <div className="example-buttons">
            <button
              className="example-btn"
              onClick={() => loadExample("flowchart")}
            >
              Flowchart
            </button>
            <button
              className="example-btn"
              onClick={() => loadExample("sequence")}
            >
              Sequence
            </button>
            <button
              className="example-btn"
              onClick={() => loadExample("gantt")}
            >
              Gantt
            </button>
            <button
              className="example-btn"
              onClick={() => loadExample("class")}
            >
              Class
            </button>
          </div>
        </div>
      </div>

      {/* Right Panel - Display */}
      <div className="right-panel">
        <div className="panel-header">
          <h2>Diagram Preview</h2>
          <div className="diagram-info">
            <span className={statusClass}>
              {statusClass === "loading" && <span className="loading"></span>}
              {diagramStatus}
            </span>
          </div>
        </div>
        <div ref={diagramContainerRef} className="diagram-container">
          <div className="placeholder">
            <div className="placeholder-icon">📊</div>
            <p>Enter Mermaid code to see your diagram</p>
          </div>
        </div>
      </div>
    </div>
  );
}
