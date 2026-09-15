import React, { useEffect, useRef, useState } from "react";
import classNames from "classnames";
import { Popover, ColorPicker, Button, Tooltip } from "antd";
import {
  DeleteOutlined,
  EditOutlined,
  HighlightOutlined,
} from "@ant-design/icons";
import styles from "./DrawingBoardNode.less";

interface DrawingBoardNodeProps {
  node: LogicFlow.DrawingBoardNode;
  i18n: I18nFn;
  onUpdateNode?: (node: LogicFlow.Node) => void;
}

type Point = { x: number; y: number };

const DrawingBoardNode: React.FC<DrawingBoardNodeProps> = (props) => {
  const { node, i18n, onUpdateNode } = props;
  const [editing, setEditing] = useState(false);
  const [color, setColor] = useState<string>("#000000");
  const [lineWidth, setLineWidth] = useState<number>(2);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef<Point | null>(null);

  // 绘制已保存的图像到 canvas
  const redrawSavedImage = () => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const rect = container.getBoundingClientRect();
    canvas.width = rect.width;
    canvas.height = rect.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = node.bgColor || "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (node.drawImage) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      };
      img.src = node.drawImage;
    }
  };

  useEffect(() => {
    if (editing) {
      // 进入编辑模式时初始化 canvas
      requestAnimationFrame(redrawSavedImage);
    }
  }, [editing]);

  const getCanvasPoint = (e: React.MouseEvent<HTMLCanvasElement>): Point => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    e.stopPropagation();
    drawingRef.current = true;
    lastPointRef.current = getCanvasPoint(e);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    e.stopPropagation();
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const current = getCanvasPoint(e);
    const last = lastPointRef.current;
    if (last) {
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(last.x, last.y);
      ctx.lineTo(current.x, current.y);
      ctx.stroke();
    }
    lastPointRef.current = current;
  };

  const handleMouseUp = () => {
    drawingRef.current = false;
    lastPointRef.current = null;
  };

  const handleMouseLeave = () => {
    handleMouseUp();
  };

  const handleSave = () => {
    const canvas = canvasRef.current;
    if (canvas && onUpdateNode) {
      const dataUrl = canvas.toDataURL("image/png");
      onUpdateNode({
        ...node,
        drawImage: dataUrl,
      } as LogicFlow.DrawingBoardNode);
    }
    setEditing(false);
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.fillStyle = node.bgColor || "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  };

  const toolbar = (
    <div className={styles.toolbar} onMouseDown={(e) => e.stopPropagation()}>
      <ColorPicker
        size="small"
        value={color}
        onChange={(c) => setColor(c.toHexString())}
      />
      <Tooltip title={i18n.text("block.flow.node.drawingBoard.lineWidth")}>
        <select
          className={styles.widthSelect}
          value={lineWidth}
          onChange={(e) => setLineWidth(Number(e.target.value))}
        >
          <option value={1}>1</option>
          <option value={2}>2</option>
          <option value={4}>4</option>
          <option value={6}>6</option>
          <option value={10}>10</option>
        </select>
      </Tooltip>
      <Tooltip title={i18n.text("block.flow.node.drawingBoard.clear")}>
        <Button size="small" icon={<DeleteOutlined />} onClick={handleClear} />
      </Tooltip>
      <Button size="small" type="primary" onClick={handleSave}>
        {i18n.text("block.flow.node.drawingBoard.done")}
      </Button>
    </div>
  );

  return (
    <div
      ref={containerRef}
      className={classNames(styles.container, { [styles.editing]: editing })}
      onDoubleClick={(e) => {
        if (!editing) {
          e.stopPropagation();
          setEditing(true);
        }
      }}
      style={{
        background: node.bgColor || "#ffffff",
      }}
    >
      {editing ? (
        <>
          <Popover
            content={toolbar}
            trigger="click"
            placement="topLeft"
            open={editing}
          >
            <div className={styles.toolbarAnchor}>
              <Tooltip
                title={i18n.text("block.flow.node.drawingBoard.toolbar")}
              >
                <Button size="small" icon={<HighlightOutlined />} />
              </Tooltip>
            </div>
          </Popover>
          <canvas
            ref={canvasRef}
            className={styles.canvas}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseLeave}
          />
        </>
      ) : (
        <div className={styles.imageWrap}>
          {node.drawImage ? (
            <img src={node.drawImage} alt="drawing" className={styles.image} />
          ) : (
            <div className={styles.placeholder}>
              <EditOutlined />
              <span>{i18n.text("block.flow.node.drawingBoard.start")}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default DrawingBoardNode;
