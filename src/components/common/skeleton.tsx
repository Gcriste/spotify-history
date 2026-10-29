type SkeletonProps = { className?: string }

const Skeleton = ({ className }: SkeletonProps) => {
  return (
    <div
      className={`w-full rounded bg-[linear-gradient(90deg,#27272a_0px,#3f3f46_300px,#27272a_600px)] bg-[length:1400px_100%] animate-shimmer ${className}`}
    />
  )
}

export default Skeleton
