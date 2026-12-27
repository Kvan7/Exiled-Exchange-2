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

export interface CountingVariable {
  id: string;
  hotkey: string | null;
  value: number;
  increment: number;
  autoIncrement:
    | {
        // remaining without extra data
        type:
          | AutoIncrement.None
          | AutoIncrement.AnyZone
          | AutoIncrement.Hideout
          | AutoIncrement.Map;
      }
    | {
        type: AutoIncrement.SpecificZone;
        zone: string | null;
      }
    | {
        type: AutoIncrement.ClientLogEvent;
        logEvent: ClientLogInfoType | null;
      };
}

export interface CounterWidget extends Widget {
  anchor: Anchor;
  formattableText: string;
  txtPath: string;
  pauseAutoIncrements: boolean;
  /**
   * Element for each counter this is tracking, order only defines how they show up in ee2 ui
   */
  variables: CountingVariable[];
}
