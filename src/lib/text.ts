// Lets long dotted names such as "AspNetCore.DeviceBoundSessions" wrap after a dot on narrow screens.
// Only for titles from this repository, because the result is inserted as HTML.
export const breakAtDots = (text: string) => text.replaceAll(/\.(?=\S)/g, '.<wbr>');
