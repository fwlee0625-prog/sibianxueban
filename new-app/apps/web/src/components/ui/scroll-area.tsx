import * as React from "react";
import { cn } from "../../lib/utils";

/** 统一样式的滚动区域：细滚动条、悬停加深、滚动到底不带动外层页面。支持 ref，便于定位到最新一条内容。 */
export const ScrollArea = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(({ className, tabIndex = 0, ...props }, ref) => {
  return <div {...props} ref={ref} tabIndex={tabIndex} className={cn("ui-scroll-area", className)} />;
});
ScrollArea.displayName = "ScrollArea";
