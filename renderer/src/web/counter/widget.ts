import { ClientLogInfoType } from "@/web/client-log/client-log-parser";
import { Anchor, Widget } from "@/web/overlay/widgets";

export enum AutoIncrement {
  None = "",
  AnyZone = "any_zone",
  Hideout = "hideout",
  Map = "map",
  SpecificZone = "specific_zone",
  ClientLogEvent = "client_log_event",
}

export interface CounterWidget extends Widget {
  anchor: Anchor;
  formattableText: string;
  txtPath: string;
  variables: Array<{
    id: string;
    hotkey: string | null;
    value: number;
    increment: number;
    autoIncrement: AutoIncrement;
    zone: string | null;
    clientLogEvent: ClientLogInfoType | null;
  }>;
}
