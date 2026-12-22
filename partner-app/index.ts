import { registerRootComponent } from "expo";
import "./src/location"; // the background location task has to be known before any screen loads
import App from "./src/App";

registerRootComponent(App);
