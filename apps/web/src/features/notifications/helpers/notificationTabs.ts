import type {NotificationTab} from "@animan/contracts";

export {isNotificationTab, type NotificationTab, tabTypes, typeToTab} from "@animan/contracts";

export const NOTIFICATION_TABS: {key: NotificationTab; label: string}[] = [
    {key: "all", label: "Усі"},
    {key: "episode", label: "Епізоди"},
    {key: "reply", label: "Відповіді"},
    {key: "system", label: "Системні"},
];
