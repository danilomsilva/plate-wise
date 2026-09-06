interface StepHeadingProps {
  title: string;
  reason?: string;
}

export function StepHeading({ title, reason }: StepHeadingProps) {
  return (
    <div>
      <h1 className="text-[26px] font-semibold leading-[1.3] tracking-[-0.015em] text-ink">
        {title}
      </h1>
      {reason && (
        <p className="mt-3 text-[15px] leading-[1.5] text-ink-quiet text-pretty">{reason}</p>
      )}
    </div>
  );
}
