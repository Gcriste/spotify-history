import type { FC, PropsWithChildren } from 'react'
import Text from './text'

type ContainerProps = PropsWithChildren & {
  title?: string
  subtitle?: string
}

const Container: FC<ContainerProps> = ({ title, subtitle, children }) => {
  return (
    <div className="flex flex-col items-start gap-8 mx-auto px-4 sm:px-6 lg:px-8 py-6">
      {title && (
        <Text variant="heading" size="xLarge">
          {title}
        </Text>
      )}
      {subtitle && (
        <Text variant="subheading" size="large">
          {subtitle}
        </Text>
      )}
      {children}
    </div>
  )
}

export default Container
