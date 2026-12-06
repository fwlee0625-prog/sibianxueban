import { Link } from "react-router-dom";
import { Button } from "../../components/ui/button";

/** 未知路径兜底页。 */
export function NotFoundRoute() {
  return (
    <main className="page-home-width py-8">
      <div className="app-glass flex flex-col items-center gap-4 px-5 py-14 text-center sm:py-20">
        <p className="text-xs font-medium uppercase tracking-[.18em] text-muted-foreground">404</p>
        <h1 className="text-2xl font-semibold tracking-tight">没有找到这个页面</h1>
        <p className="max-w-md text-sm leading-7 text-muted-foreground">地址可能已经失效。回到学习首页继续五课学习，或进入教师管理查看学习过程。</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button asChild><Link to="/">返回学习首页</Link></Button>
          <Button asChild variant="outline"><Link to="/teacher">教师管理</Link></Button>
        </div>
      </div>
    </main>
  );
}
