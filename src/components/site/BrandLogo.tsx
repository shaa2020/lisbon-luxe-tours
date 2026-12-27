import { DEFAULT_BRAND_LOGO, useSiteBrand } from "@/lib/brand";

type BrandLogoProps = {
  brandName?: string;
  logoUrl?: string | null;
  imageHeightClassName?: string;
  className?: string;
};

export function BrandLogo({
  brandName,
  logoUrl,
  imageHeightClassName = "h-8 lg:h-7 xl:h-8",
  className,
}: BrandLogoProps) {
  const brand = useSiteBrand();
  const resolvedBrandName = brandName ?? brand.brandName;
  const resolvedLogoUrl = (logoUrl === undefined ? brand.logoUrl : logoUrl) || DEFAULT_BRAND_LOGO;

  return (
    <div className={`flex items-center ${className ?? ""}`.trim()}>
      <img
        src={resolvedLogoUrl}
        alt={resolvedBrandName}
        className={`${imageHeightClassName} w-auto max-w-[220px] object-contain`}
      />
    </div>
  );
}
