import "./styles/input.css";
import { mountShell } from "./ui/shell";

const root = document.querySelector<HTMLElement>("#app");

if (!root) {
  throw new Error("Missing #app root element.");
}

mountShell(root);
